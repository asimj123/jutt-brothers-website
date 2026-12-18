import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { getDb, nowIso } from './db.ts';
import { logAudit, signAuthToken } from './auth.ts';
import { getUserById } from './queries.ts';

const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes after 5 failed attempts
const MAX_LOCKOUT_ATTEMPTS = 5;
const SESSION_SECONDS = 14 * 24 * 60 * 60;

function httpError(message: string, statusCode: number) {
  const err: any = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/** The administrator email stored in the database (changeable from Store Settings). */
export async function getAuthorizedOwnerEmail(): Promise<string> {
  const db = await getDb();
  const row = await db.get<{ authorized_email: string }>('SELECT authorized_email FROM owner_security WHERE id = 1');
  return (row?.authorized_email || process.env.OWNER_EMAIL || '').trim().toLowerCase();
}

async function getOwnerHash(): Promise<string | null> {
  const db = await getDb();
  const row = await db.get<{ password_hash: string }>('SELECT password_hash FROM owner_security WHERE id = 1');
  return row?.password_hash || null;
}

/** Password rules for the admin account. Returns an error message, or null when valid. */
export function validateAdminPassword(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must contain both letters and numbers.';
  }
  if (password.length > 128) return 'Password is too long.';
  return null;
}

async function getLockoutState(email: string) {
  const db = await getDb();
  const row = await db.get<{ failed_attempts: number; locked_until: string | null }>(
    'SELECT failed_attempts, locked_until FROM owner_lockouts WHERE email = ?',
    [email]
  );
  if (!row) return { locked: false, failedAttempts: 0 };
  if (row.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
    return { locked: true, failedAttempts: Number(row.failed_attempts) };
  }
  return { locked: false, failedAttempts: Number(row.failed_attempts) || 0 };
}

async function recordOwnerFailure(email: string) {
  const db = await getDb();
  const current = await getLockoutState(email);
  const attempts = current.failedAttempts + 1;
  const lockedUntil = attempts >= MAX_LOCKOUT_ATTEMPTS ? new Date(Date.now() + LOCKOUT_MS).toISOString() : null;
  await db.run(
    `INSERT INTO owner_lockouts (email, failed_attempts, locked_until, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (email) DO UPDATE SET failed_attempts = excluded.failed_attempts,
       locked_until = excluded.locked_until, updated_at = excluded.updated_at`,
    [email, lockedUntil ? 0 : attempts, lockedUntil, nowIso()]
  );
  return { locked: Boolean(lockedUntil) };
}

export async function verifyOwnerPassword(candidate: string): Promise<boolean> {
  const hash = await getOwnerHash();
  return Boolean(hash) && bcrypt.compareSync(candidate, hash!);
}

export async function loginOwnerWithEmailAndPassword(params: {
  email: string;
  password: string;
  ipAddress: string;
  userAgent: string;
}) {
  const db = await getDb();
  const email = String(params.email || '').trim().toLowerCase();
  const authorized = await getAuthorizedOwnerEmail();

  // Same message for wrong email or wrong password, so the admin email can't be guessed.
  if (!email || email !== authorized) {
    logAudit({ actorName: email || 'Unknown', actorRole: 'Unauthenticated', module: 'Security', action: 'owner_login_rejected', description: 'Unknown admin email', ip: params.ipAddress });
    throw httpError('Invalid admin email or password.', 401);
  }

  const lock = await getLockoutState(authorized);
  if (lock.locked) {
    throw httpError('Admin login is temporarily locked after repeated failed attempts. Try again in 15 minutes.', 423);
  }

  if (!(await verifyOwnerPassword(String(params.password || '')))) {
    const res = await recordOwnerFailure(authorized);
    throw httpError(
      res.locked ? 'Too many incorrect attempts. Admin login locked for 15 minutes.' : 'Invalid admin email or password.',
      res.locked ? 423 : 401
    );
  }

  const ownerHash = (await getOwnerHash())!;
  const result = await db.tx(async (q) => {
    await q.run('DELETE FROM owner_lockouts WHERE email = ?', [authorized]);

    let owner = await q.get<{ id: number }>('SELECT id FROM users WHERE LOWER(email) = ?', [authorized]);
    if (!owner) {
      const id = await q.insert(
        `INSERT INTO users (name, email, phone, password_hash, role) VALUES ('JUTT BROTHERS Administrator', ?, '', ?, 'owner')`,
        [authorized, ownerHash]
      );
      owner = { id };
    } else {
      await q.run(`UPDATE users SET role = 'owner', password_hash = ? WHERE id = ?`, [ownerHash, owner.id]);
    }

    const tokenId = crypto.randomUUID();
    await q.run(
      'INSERT INTO user_sessions (user_id, token_id, device_info, ip_address, expires_at) VALUES (?, ?, ?, ?, ?)',
      [owner.id, tokenId, (params.userAgent || 'Web Browser').slice(0, 250), params.ipAddress, new Date(Date.now() + SESSION_SECONDS * 1000).toISOString()]
    );
    return { userId: Number(owner.id), tokenId };
  });

  logAudit({ actorId: result.userId, actorName: authorized, actorRole: 'Owner', module: 'Security', action: 'owner_logged_in', description: 'Admin signed in', ip: params.ipAddress });

  const token = await signAuthToken(
    { userId: result.userId, email: authorized, role: 'owner', tokenId: result.tokenId },
    SESSION_SECONDS
  );
  const user = await getUserById(result.userId);
  return { token, user, durationSec: SESSION_SECONDS };
}

export async function changeOwnerPassword(params: {
  userId: number;
  currentPassword: string;
  newPassword: string;
  confirmPassword?: string;
  currentTokenId?: string;
}) {
  const newPassword = String(params.newPassword || '');
  if (params.confirmPassword !== undefined && newPassword !== String(params.confirmPassword)) {
    throw httpError('New password and confirmation do not match.', 400);
  }
  const problem = validateAdminPassword(newPassword);
  if (problem) throw httpError(problem, 400);
  if (!(await verifyOwnerPassword(String(params.currentPassword || '')))) {
    throw httpError('Current admin password is incorrect.', 401);
  }
  if (await verifyOwnerPassword(newPassword)) {
    throw httpError('New password must be different from the current password.', 400);
  }

  const hash = bcrypt.hashSync(newPassword, 12);
  const db = await getDb();
  await db.tx(async (q) => {
    await q.run('UPDATE owner_security SET password_hash = ?, updated_at = ? WHERE id = 1', [hash, nowIso()]);
    await q.run('UPDATE users SET password_hash = ? WHERE id = ?', [hash, params.userId]);
    // Sign out every other device that was logged in as admin.
    await q.run('UPDATE user_sessions SET is_revoked = 1 WHERE user_id = ? AND token_id <> ?', [
      params.userId,
      params.currentTokenId || '',
    ]);
  });
}

export async function changeOwnerEmail(params: { userId: number; currentPassword: string; newEmail: string }) {
  const newEmail = String(params.newEmail || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) throw httpError('Enter a valid email address.', 400);
  if (!(await verifyOwnerPassword(String(params.currentPassword || '')))) {
    throw httpError('Current admin password is incorrect.', 401);
  }
  const db = await getDb();
  const clash = await db.get('SELECT id FROM users WHERE LOWER(email) = ? AND id <> ?', [newEmail, params.userId]);
  if (clash) throw httpError('That email address is already used by another account.', 409);

  await db.tx(async (q) => {
    await q.run('UPDATE owner_security SET authorized_email = ?, updated_at = ? WHERE id = 1', [newEmail, nowIso()]);
    await q.run('UPDATE users SET email = ? WHERE id = ?', [newEmail, params.userId]);
  });
  return newEmail;
}
