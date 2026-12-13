import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db, withTransaction } from './db.ts';
import { logAudit, signAuthToken } from './auth.ts';
import { getUserById } from './queries.ts';

const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes after 5 failed attempts
const MAX_LOCKOUT_ATTEMPTS = 5;

// Ensure lockouts and owner security tables exist
try {
  db.exec(`
    CREATE TABLE IF NOT EXISTS owner_lockouts (
      email TEXT PRIMARY KEY,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      updated_at TEXT DEFAULT (datetime('now'))
    );
  `);
} catch {
  // table already created
}

function cleanEnv(val: string | undefined): string {
  return String(val || '').trim().replace(/^["']|["']$/g, '').trim();
}

export function getAuthorizedOwnerEmail(): string {
  return (cleanEnv(process.env.OWNER_EMAIL) || 'asimj1234567@gmail.com').toLowerCase();
}

export function isOwnerPasswordConfigured(): boolean {
  const secRow = db.prepare(`SELECT password_hash FROM owner_security WHERE id = 1`).get() as
    | { password_hash: string | null }
    | undefined;
  return Boolean(
    secRow?.password_hash ||
      cleanEnv(process.env.OWNER_VERIFICATION_PASSWORD_HASH) ||
      cleanEnv(process.env.OWNER_VERIFICATION_PASSWORD)
  );
}

export function verifyOwnerPasswordSecret(candidate: string): {
  configured: boolean;
  valid: boolean;
  hashToPersist?: string;
} {
  const secRow = db.prepare(`SELECT password_hash FROM owner_security WHERE id = 1`).get() as
    | { password_hash: string | null }
    | undefined;

  if (secRow?.password_hash) {
    return {
      configured: true,
      valid: bcrypt.compareSync(candidate, secRow.password_hash),
    };
  }

  const envHash = cleanEnv(process.env.OWNER_VERIFICATION_PASSWORD_HASH);
  if (envHash) {
    return {
      configured: true,
      valid: bcrypt.compareSync(candidate, envHash),
      hashToPersist: envHash,
    };
  }

  const envPlain = cleanEnv(process.env.OWNER_VERIFICATION_PASSWORD);
  if (envPlain) {
    const a = Buffer.from(candidate, 'utf8');
    const b = Buffer.from(envPlain, 'utf8');
    const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    return {
      configured: true,
      valid,
      hashToPersist: valid ? bcrypt.hashSync(candidate, 12) : undefined,
    };
  }

  return { configured: false, valid: false };
}

function getLockoutState(email: string): { locked: boolean; lockedUntil?: string; failedAttempts: number } {
  const row = db.prepare(`SELECT * FROM owner_lockouts WHERE email = ?`).get(email) as
    | { email: string; failed_attempts: number; locked_until: string | null }
    | undefined;
  if (!row) return { locked: false, failedAttempts: 0 };
  if (row.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
    return { locked: true, lockedUntil: row.locked_until, failedAttempts: row.failed_attempts };
  }
  return { locked: false, failedAttempts: row.failed_attempts || 0 };
}

function recordOwnerFailure(email: string, _ipAddress: string, _reason: string) {
  const current = getLockoutState(email);
  const nextAttempts = current.failedAttempts + 1;
  const lockedUntil =
    nextAttempts >= MAX_LOCKOUT_ATTEMPTS ? new Date(Date.now() + LOCKOUT_MS).toISOString() : null;

  db.prepare(
    `INSERT INTO owner_lockouts (email, failed_attempts, locked_until, updated_at)
     VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(email) DO UPDATE SET
       failed_attempts = excluded.failed_attempts,
       locked_until = excluded.locked_until,
       updated_at = datetime('now')`
  ).run(email, nextAttempts, lockedUntil);

  return { locked: Boolean(lockedUntil), lockedUntil };
}

function clearOwnerLockout(email: string) {
  db.prepare(`DELETE FROM owner_lockouts WHERE email = ?`).run(email);
}

export function loginOwnerWithEmailAndPassword(params: {
  email: string;
  password: string;
  ipAddress: string;
  userAgent: string;
}) {
  const normalized = String(params.email || '').trim().toLowerCase();
  const authorized = getAuthorizedOwnerEmail();

  if (!normalized || normalized !== authorized) {
    logAudit({
      actorName: normalized || 'Unknown',
      actorRole: 'Unauthenticated',
      module: 'Security',
      action: 'owner_unauthorized_email_rejected',
      description: 'Rejected unauthorized admin login email attempt',
      ip: params.ipAddress,
    });
    const err: any = new Error('Invalid admin email or password.');
    err.statusCode = 403;
    throw err;
  }

  const lock = getLockoutState(authorized);
  if (lock.locked) {
    const err: any = new Error('Admin login temporarily locked due to repeated failed attempts. Try again in 15 minutes.');
    err.statusCode = 423;
    throw err;
  }

  const pwCheck = verifyOwnerPasswordSecret(String(params.password || ''));
  if (!pwCheck.configured) {
    const err: any = new Error(
      'Admin password is not configured on the server. Set OWNER_VERIFICATION_PASSWORD_HASH or OWNER_VERIFICATION_PASSWORD in .env.'
    );
    err.statusCode = 503;
    throw err;
  }

  if (!pwCheck.valid) {
    const lockRes = recordOwnerFailure(authorized, params.ipAddress, 'Invalid admin password');
    const err: any = new Error(
      lockRes.locked
        ? 'Too many incorrect password attempts. Admin login locked for 15 minutes.'
        : 'Invalid admin email or password.'
    );
    err.statusCode = lockRes.locked ? 423 : 401;
    throw err;
  }

  const result = withTransaction(() => {
    clearOwnerLockout(authorized);

    const effectiveHash =
      pwCheck.hashToPersist ||
      (db.prepare(`SELECT password_hash FROM owner_security WHERE id = 1`).get() as any)?.password_hash ||
      bcrypt.hashSync(String(params.password), 12);

    db.prepare(
      `INSERT INTO owner_security (id, authorized_email, password_hash, updated_at)
       VALUES (1, ?, ?, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET
         authorized_email = excluded.authorized_email,
         password_hash = COALESCE(owner_security.password_hash, excluded.password_hash),
         updated_at = datetime('now')`
    ).run(authorized, effectiveHash);

    let ownerRow = db.prepare(`SELECT * FROM users WHERE LOWER(email) = ?`).get(authorized) as any;

    if (!ownerRow) {
      const info = db
        .prepare(
          `INSERT INTO users (name, email, phone, password_hash, role)
           VALUES ('JUTT BROTHERS Administrator', ?, '+92 300 8472911', ?, 'owner')`
        )
        .run(authorized, effectiveHash);
      ownerRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(info.lastInsertRowid);
    } else {
      db.prepare(`UPDATE users SET role = 'owner', password_hash = ? WHERE id = ?`).run(
        effectiveHash,
        ownerRow.id
      );
    }

    const tokenId = crypto.randomUUID();
    const durationSec = 14 * 24 * 60 * 60; // 14 days
    const expiresAt = new Date(Date.now() + durationSec * 1000).toISOString();
    db.prepare(
      `INSERT INTO user_sessions (user_id, token_id, device_info, ip_address, expires_at) VALUES (?, ?, ?, ?, ?)`
    ).run(ownerRow.id, tokenId, params.userAgent || 'Web Browser', params.ipAddress, expiresAt);

    return { userId: ownerRow.id, tokenId, durationSec };
  });

  logAudit({
    actorId: result.userId,
    actorName: 'JUTT BROTHERS Administrator',
    actorRole: 'Owner',
    module: 'Security',
    action: 'owner_logged_in',
    recordId: result.userId,
    description: `Authorized admin (${authorized}) signed in`,
    ip: params.ipAddress,
  });

  const token = signAuthToken(
    {
      userId: result.userId,
      email: authorized,
      role: 'owner',
      tokenId: result.tokenId,
    },
    result.durationSec
  );

  const user = getUserById(result.userId);
  return { token, user, durationSec: result.durationSec };
}

export function changeOwnerVerificationPassword(params: {
  userId: number;
  currentPassword: string;
  newPassword: string;
  currentTokenId?: string;
  ipAddress?: string;
}) {
  if (!params.newPassword || String(params.newPassword).length < 6) {
    const err: any = new Error('New admin password must be at least 6 characters long.');
    err.statusCode = 400;
    throw err;
  }

  const check = verifyOwnerPasswordSecret(String(params.currentPassword || ''));
  if (!check.configured || !check.valid) {
    const err: any = new Error('Current admin password is incorrect.');
    err.statusCode = 401;
    throw err;
  }

  const newHash = bcrypt.hashSync(String(params.newPassword), 12);
  const authorized = getAuthorizedOwnerEmail();

  withTransaction(() => {
    db.prepare(
      `INSERT INTO owner_security (id, authorized_email, password_hash, updated_at)
       VALUES (1, ?, ?, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET password_hash = excluded.password_hash, updated_at = datetime('now')`
    ).run(authorized, newHash);

    db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(newHash, params.userId);

    if (params.currentTokenId) {
      db.prepare(`UPDATE user_sessions SET is_revoked = 1 WHERE user_id = ? AND token_id != ?`).run(
        params.userId,
        params.currentTokenId
      );
    }
  });

  logAudit({
    actorId: params.userId,
    actorName: 'JUTT BROTHERS Administrator',
    actorRole: 'Owner',
    module: 'Security',
    action: 'owner_password_changed',
    recordId: params.userId,
    description: `Admin password updated and secondary sessions revoked`,
    ip: params.ipAddress,
  });
}
