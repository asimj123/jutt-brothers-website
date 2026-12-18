import { Router, type Request, type Response, type NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { getDb } from '../db.ts';
import {
  type AuthedRequest,
  clearAuthCookies,
  issueCsrfCookie,
  optionalAuth,
  requireAuth,
  setAuthCookies,
  signAuthToken,
} from '../auth.ts';
import { changeOwnerEmail, changeOwnerPassword, loginOwnerWithEmailAndPassword } from '../ownerSecurity.ts';
import { getUserById, hydrateOrders } from '../queries.ts';

export const authRouter = Router();

type Handler = (req: AuthedRequest, res: Response, next: NextFunction) => Promise<unknown>;
const wrap = (fn: Handler) => (req: Request, res: Response, next: NextFunction) =>
  fn(req as AuthedRequest, res, next).catch((err: any) => {
    res.status(err?.statusCode || 400).json({ error: err?.message || 'Request failed' });
  });

const CUSTOMER_SESSION_SECONDS = 7 * 24 * 60 * 60;

async function startCustomerSession(req: Request, res: Response, user: { id: number; email: string; role: string }) {
  const db = await getDb();
  const tokenId = crypto.randomUUID();
  await db.run(
    'INSERT INTO user_sessions (user_id, token_id, device_info, ip_address, expires_at) VALUES (?, ?, ?, ?, ?)',
    [
      user.id,
      tokenId,
      String(req.headers['user-agent'] || 'Web Browser').slice(0, 250),
      req.ip || '',
      new Date(Date.now() + CUSTOMER_SESSION_SECONDS * 1000).toISOString(),
    ]
  );
  const token = await signAuthToken(
    { userId: user.id, email: user.email, role: user.role as any, tokenId },
    CUSTOMER_SESSION_SECONDS
  );
  setAuthCookies(req, res, token, CUSTOMER_SESSION_SECONDS);
  return token;
}

authRouter.get('/csrf', (req, res) => {
  res.json({ csrfToken: issueCsrfCookie(req, res) });
});

// Administrator login (email + password)
authRouter.post(
  '/owner/login',
  wrap(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Admin email and password are required.' });
    const result = await loginOwnerWithEmailAndPassword({
      email: String(email),
      password: String(password),
      ipAddress: req.ip || '',
      userAgent: String(req.headers['user-agent'] || ''),
    });
    setAuthCookies(req, res, result.token, result.durationSec);
    res.json({ success: true, user: result.user, token: result.token });
  })
);

authRouter.post(
  '/owner/change-password',
  requireAuth,
  wrap(async (req, res) => {
    if (req.authUser?.role !== 'owner') return res.status(403).json({ error: 'Only the store owner can change admin credentials.' });
    const { currentPassword, newPassword, confirmPassword } = req.body || {};
    await changeOwnerPassword({
      userId: req.authUser.id,
      currentPassword: String(currentPassword || ''),
      newPassword: String(newPassword || ''),
      confirmPassword: confirmPassword === undefined ? undefined : String(confirmPassword),
      currentTokenId: req.authUser.tokenId,
    });
    res.json({ success: true, message: 'Admin password updated. Other devices have been signed out.' });
  })
);

authRouter.post(
  '/owner/change-email',
  requireAuth,
  wrap(async (req, res) => {
    if (req.authUser?.role !== 'owner') return res.status(403).json({ error: 'Only the store owner can change admin credentials.' });
    const email = await changeOwnerEmail({
      userId: req.authUser.id,
      currentPassword: String(req.body?.currentPassword || ''),
      newEmail: String(req.body?.newEmail || ''),
    });
    res.json({ success: true, email, message: 'Admin email updated. Use the new email next time you sign in.' });
  })
);

// Customer registration
authRouter.post(
  '/register',
  wrap(async (req, res) => {
    const { name, email, phone, password, address, city, province, postalCode } = req.body || {};
    if (!name || !email || !password) return res.status(400).json({ error: 'Full name, email, and password are required' });
    if (String(password).length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
    const db = await getDb();
    const normalizedEmail = String(email).trim().toLowerCase();
    if (await db.get('SELECT id FROM users WHERE LOWER(email) = ?', [normalizedEmail])) {
      return res.status(409).json({ error: 'An account with this email address already exists. Please sign in.' });
    }
    const id = await db.insert(
      `INSERT INTO users (name, email, phone, password_hash, role, address, city, province, postal_code)
       VALUES (?, ?, ?, ?, 'customer', ?, ?, ?, ?)`,
      [
        String(name).trim(),
        normalizedEmail,
        String(phone || '').trim(),
        bcrypt.hashSync(String(password), 10),
        String(address || '').trim(),
        String(city || '').trim(),
        String(province || '').trim(),
        String(postalCode || '').trim(),
      ]
    );
    const token = await startCustomerSession(req, res, { id, email: normalizedEmail, role: 'customer' });
    res.status(201).json({ success: true, user: await getUserById(id), token });
  })
);

// Customer login
authRouter.post(
  '/login',
  wrap(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
    const db = await getDb();
    const row = await db.get('SELECT * FROM users WHERE LOWER(email) = ?', [String(email).trim().toLowerCase()]);
    if (!row?.password_hash || !bcrypt.compareSync(String(password), row.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const token = await startCustomerSession(req, res, { id: Number(row.id), email: row.email, role: row.role });
    res.json({ success: true, user: await getUserById(Number(row.id)), token });
  })
);

authRouter.get(
  '/me',
  optionalAuth,
  wrap(async (req, res) => {
    res.json({ user: req.authUser ? await getUserById(req.authUser.id) : null });
  })
);

authRouter.patch(
  '/profile',
  requireAuth,
  wrap(async (req, res) => {
    const { name, phone, address, city, province, postalCode } = req.body || {};
    const db = await getDb();
    await db.run(
      `UPDATE users SET
        name = COALESCE(?, name), phone = COALESCE(?, phone), address = COALESCE(?, address),
        city = COALESCE(?, city), province = COALESCE(?, province), postal_code = COALESCE(?, postal_code)
       WHERE id = ?`,
      [
        name ? String(name).trim() : null,
        phone ? String(phone).trim() : null,
        address !== undefined ? String(address).trim() : null,
        city !== undefined ? String(city).trim() : null,
        province !== undefined ? String(province).trim() : null,
        postalCode !== undefined ? String(postalCode).trim() : null,
        req.authUser!.id,
      ]
    );
    res.json({ success: true, user: await getUserById(req.authUser!.id) });
  })
);

authRouter.get(
  '/my-orders',
  requireAuth,
  wrap(async (req, res) => {
    const db = await getDb();
    const rows = await db.all('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC', [req.authUser!.id]);
    res.json({ orders: await hydrateOrders(rows) });
  })
);

authRouter.post(
  '/logout',
  optionalAuth,
  wrap(async (req, res) => {
    if (req.authUser?.tokenId) {
      const db = await getDb();
      await db.run('UPDATE user_sessions SET is_revoked = 1 WHERE token_id = ?', [req.authUser.tokenId]);
    }
    clearAuthCookies(req, res);
    res.json({ success: true });
  })
);
