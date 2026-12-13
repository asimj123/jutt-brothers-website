import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { db } from '../db.ts';
import {
  type AuthedRequest,
  clearAuthCookies,
  issueCsrfCookie,
  logAudit,
  optionalAuth,
  requireAuth,
  setAuthCookies,
  signAuthToken,
} from '../auth.ts';
import {
  changeOwnerVerificationPassword,
  getAuthorizedOwnerEmail,
  isOwnerPasswordConfigured,
  loginOwnerWithEmailAndPassword,
} from '../ownerSecurity.ts';
import { getOrderByIdOrNumber, getUserById } from '../queries.ts';

export const authRouter = Router();

// Issue / inspect CSRF token cookie for client SPA
authRouter.get('/csrf', (req, res) => {
  const csrfToken = issueCsrfCookie(req, res);
  res.json({ csrfToken });
});

// Safe configuration status (never exposes secrets or authorized owner email)
authRouter.get('/owner/config-status', (_req, res) => {
  res.json({
    ownerPasswordConfigured: isOwnerPasswordConfigured(),
  });
});

// Direct Admin Login (authorized email + password only, single-step, no OTP!)
authRouter.post('/owner/login', (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Admin email and password are required.' });
    }

    const result = loginOwnerWithEmailAndPassword({
      email: String(email),
      password: String(password),
      ipAddress: req.ip || '127.0.0.1',
      userAgent: req.headers['user-agent'] || 'Web Browser',
    });

    setAuthCookies(req, res, result.token, result.durationSec);
    res.json({ success: true, user: result.user, token: result.token });
  } catch (err: any) {
    res.status(err?.statusCode || 401).json({ error: err?.message || 'Admin login failed.' });
  }
});

// Rotate admin login password (requires authenticated Owner session)
authRouter.post('/owner/change-password', requireAuth, (req: AuthedRequest, res) => {
  try {
    if (req.authUser?.role !== 'owner') {
      return res.status(403).json({ error: 'Only the store owner can rotate admin credentials.' });
    }
    const { currentPassword, newPassword } = req.body || {};
    changeOwnerVerificationPassword({
      userId: req.authUser!.id,
      currentPassword: String(currentPassword || ''),
      newPassword: String(newPassword || ''),
      currentTokenId: req.authUser!.tokenId,
      ipAddress: req.ip || '127.0.0.1',
    });
    res.json({ success: true, message: 'Admin password updated securely.' });
  } catch (err: any) {
    res.status(err?.statusCode || 400).json({ error: err?.message || 'Failed to update admin password.' });
  }
});

authRouter.post('/owner/change-email', requireAuth, (req: AuthedRequest, res) => {
  try {
    if (req.authUser?.role !== 'owner') {
      return res.status(403).json({ error: 'Only the store owner can change the admin email.' });
    }
    const currentPassword = String(req.body?.currentPassword || '');
    const newEmail = String(req.body?.newEmail || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      return res.status(400).json({ error: 'Enter a valid new admin email.' });
    }

    const ownerSecurity = db.prepare('SELECT password_hash FROM owner_security WHERE id = 1').get() as { password_hash?: string } | undefined;
    if (!ownerSecurity?.password_hash || !bcrypt.compareSync(currentPassword, ownerSecurity.password_hash)) {
      return res.status(401).json({ error: 'Current admin password is incorrect.' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ?').get(newEmail, req.authUser.id);
    if (existing) {
      return res.status(409).json({ error: 'That email address is already used by another account.' });
    }

    db.prepare('UPDATE owner_security SET authorized_email = ?, updated_at = datetime(\'now\') WHERE id = 1').run(newEmail);
    db.prepare('UPDATE users SET email = ? WHERE id = ?').run(newEmail, req.authUser.id);

    res.json({ success: true, email: newEmail, message: 'Admin email updated securely.' });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Failed to update admin email.' });
  }
});

// Register customer account
authRouter.post('/register', (req, res) => {
  try {
    const { name, email, phone, password, address, city, province, postalCode } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Full name, email, and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = db.prepare(`SELECT id FROM users WHERE LOWER(email) = ?`).get(normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email address already exists. Please sign in.' });
    }

    const hash = bcrypt.hashSync(String(password), 10);

    const info = db
      .prepare(
        `INSERT INTO users (name, email, phone, password_hash, role, address, city, province, postal_code)
         VALUES (?, ?, ?, ?, 'customer', ?, ?, ?, ?)`
      )
      .run(
        String(name).trim(),
        normalizedEmail,
        String(phone || '').trim(),
        hash,
        String(address || '').trim(),
        String(city || '').trim(),
        String(province || '').trim(),
        String(postalCode || '').trim()
      );

    const userId = Number(info.lastInsertRowid);
    const tokenId = crypto.randomUUID();
    const durationSec = 7 * 24 * 60 * 60; // 7 days
    const expiresAt = new Date(Date.now() + durationSec * 1000).toISOString();

    db.prepare(
      `INSERT INTO user_sessions (user_id, token_id, device_info, ip_address, expires_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(userId, tokenId, req.headers['user-agent'] || 'Web Browser', req.ip || '127.0.0.1', expiresAt);

    const token = signAuthToken(
      {
        userId,
        email: normalizedEmail,
        role: 'customer',
        tokenId,
      },
      durationSec
    );

    setAuthCookies(req, res, token, durationSec);
    const user = getUserById(userId);

    res.status(201).json({ success: true, user, token });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Registration failed' });
  }
});

// Customer login
authRouter.post('/login', (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    let userRow = db.prepare(`SELECT * FROM users WHERE LOWER(email) = ?`).get(normalizedEmail) as any;

    let match = false;
    if (userRow?.password_hash) {
      match = bcrypt.compareSync(String(password), userRow.password_hash);
    }

    // Support store owner logging in with owner credentials across both portals
    if (!match && normalizedEmail === getAuthorizedOwnerEmail()) {
      const secRow = db.prepare(`SELECT password_hash FROM owner_security WHERE id = 1`).get() as any;
      if (secRow?.password_hash && bcrypt.compareSync(String(password), secRow.password_hash)) {
        match = true;
        if (!userRow) {
          const info = db
            .prepare(
              `INSERT INTO users (name, email, password_hash, role) VALUES ('JUTT BROTHERS Admin', ?, ?, 'owner')`
            )
            .run(normalizedEmail, secRow.password_hash);
          userRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(info.lastInsertRowid);
        }
      }
    }

    if (!userRow || !match) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const tokenId = crypto.randomUUID();
    const durationSec = 7 * 24 * 60 * 60;
    const expiresAt = new Date(Date.now() + durationSec * 1000).toISOString();

    db.prepare(
      `INSERT INTO user_sessions (user_id, token_id, device_info, ip_address, expires_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(userRow.id, tokenId, req.headers['user-agent'] || 'Web Browser', req.ip || '127.0.0.1', expiresAt);

    const token = signAuthToken(
      {
        userId: userRow.id,
        email: userRow.email,
        role: userRow.role as 'customer' | 'admin' | 'owner',
        tokenId,
      },
      durationSec
    );

    setAuthCookies(req, res, token, durationSec);
    const user = getUserById(userRow.id);

    res.json({ success: true, user, token });
  } catch (err: any) {
    res.status(401).json({ error: err.message || 'Login failed' });
  }
});

// Current user profile
authRouter.get('/me', optionalAuth, (req: AuthedRequest, res) => {
  if (!req.authUser) {
    return res.json({ user: null });
  }
  const user = getUserById(req.authUser.id);
  res.json({ user });
});

// Update customer profile
authRouter.patch('/profile', requireAuth, (req: AuthedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const { name, phone, address, city, province, postalCode } = req.body || {};

    db.prepare(`
      UPDATE users SET
        name = COALESCE(?, name),
        phone = COALESCE(?, phone),
        address = COALESCE(?, address),
        city = COALESCE(?, city),
        province = COALESCE(?, province),
        postal_code = COALESCE(?, postal_code)
      WHERE id = ?
    `).run(
      name ? String(name).trim() : null,
      phone ? String(phone).trim() : null,
      address !== undefined ? String(address).trim() : null,
      city !== undefined ? String(city).trim() : null,
      province !== undefined ? String(province).trim() : null,
      postalCode !== undefined ? String(postalCode).trim() : null,
      userId
    );

    const updated = getUserById(userId);
    res.json({ success: true, user: updated });
  } catch (err: any) {
    res.status(400).json({ error: 'Failed to update profile' });
  }
});

// Customer orders history
authRouter.get('/my-orders', requireAuth, (req: AuthedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const rows = db.prepare(`SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC`).all(userId) as any[];
    const orders = rows.map((r) => getOrderByIdOrNumber(r.id));
    res.json({ orders });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch customer orders' });
  }
});

// Logout
authRouter.post('/logout', optionalAuth, (req: AuthedRequest, res) => {
  if (req.authUser?.tokenId) {
    db.prepare(`UPDATE user_sessions SET is_revoked = 1 WHERE token_id = ?`).run(req.authUser.tokenId);
  }
  clearAuthCookies(req, res);
  res.json({ success: true, message: 'Logged out successfully' });
});
