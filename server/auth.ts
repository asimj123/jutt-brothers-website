import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { db } from './db.ts';

const RUNTIME_JWT_SECRET = crypto.randomBytes(48).toString('hex');
function getJwtSecret(): string {
  return process.env.JWT_SECRET?.trim() || RUNTIME_JWT_SECRET;
}

export const SESSION_COOKIE_NAME = 'jb_session';
export const CSRF_COOKIE_NAME = 'jb_csrf';

export interface AuthTokenPayload {
  userId: number;
  email: string;
  role: 'customer' | 'admin' | 'owner';
  tokenId: string;
}

export interface AuthedRequest extends Request {
  authUser?: {
    id: number;
    name: string;
    email: string;
    phone: string;
    role: 'customer' | 'admin' | 'owner';
    tokenId: string;
  };
}

export function isSecureTransport(req: Request): boolean {
  const origin = String(req.headers.origin || req.headers.referer || '').toLowerCase();
  if (origin.startsWith('https://')) return true;
  const host = String(req.hostname || '').toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1') return false;
  if (req.secure) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  if (proto.includes('https')) return true;
  return (
    process.env.NODE_ENV === 'production' ||
    process.env.VERCEL_ENV === 'production' ||
    Boolean(process.env.VERCEL)
  );
}

export function issueCsrfCookie(req: Request, res: Response): string {
  const existing = (req as any).cookies?.[CSRF_COOKIE_NAME];
  if (existing && typeof existing === 'string' && existing.length >= 24) {
    return existing;
  }
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const secure = isSecureTransport(req);
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    sameSite: secure ? 'none' : 'lax',
    secure,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return csrfToken;
}

export function setAuthCookies(req: Request, res: Response, jwtToken: string, maxAgeSeconds: number) {
  const secure = isSecureTransport(req);
  const sameSite: 'none' | 'lax' = secure ? 'none' : 'lax';
  res.cookie(SESSION_COOKIE_NAME, jwtToken, {
    httpOnly: true,
    sameSite,
    secure,
    path: '/',
    maxAge: maxAgeSeconds * 1000,
  });
  const csrfToken = crypto.randomBytes(24).toString('hex');
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    sameSite,
    secure,
    path: '/',
    maxAge: maxAgeSeconds * 1000,
  });
  return csrfToken;
}

export function clearAuthCookies(req: Request, res: Response) {
  const secure = isSecureTransport(req);
  const sameSite: 'none' | 'lax' = secure ? 'none' : 'lax';
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/', sameSite, secure });
}

export function signAuthToken(payload: AuthTokenPayload, expiresInSeconds = 60 * 60 * 24 * 7): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: expiresInSeconds });
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  return jwt.verify(token, getJwtSecret()) as AuthTokenPayload;
}

export function extractTokenFromRequest(req: Request): string | null {
  const cookieToken = (req as any).cookies?.[SESSION_COOKIE_NAME];
  if (cookieToken && typeof cookieToken === 'string') return cookieToken;
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return null;
}

export function verifyCsrfMiddleware(req: Request, res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return next();
  }

  const p = (req.path || '').toLowerCase();
  const rawUrl = (req.originalUrl || '').split('?')[0].toLowerCase();

  // Exclude public authentication endpoints and webhooks
  if (
    p.startsWith('/webhooks/') ||
    p === '/auth/login' ||
    p === '/auth/owner/login' ||
    p === '/auth/register' ||
    p === '/auth/logout' ||
    p === '/auth/csrf' ||
    rawUrl.endsWith('/auth/login') ||
    rawUrl.endsWith('/auth/owner/login') ||
    rawUrl.endsWith('/auth/register') ||
    rawUrl.endsWith('/auth/logout') ||
    rawUrl.endsWith('/auth/csrf')
  ) {
    return next();
  }

  // Bearer token in Authorization header is client-initiated (immune to cross-site form submissions)
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return next();
  }

  // Custom client header from our SPA (browsers never attach custom headers to cross-site form posts)
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return next();
  }

  const cookieToken = (req as any).cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.headers['x-csrf-token'];

  // If header is provided and non-empty from client SPA
  if (headerToken && typeof headerToken === 'string' && headerToken.length >= 16) {
    if (cookieToken && typeof cookieToken === 'string' && cookieToken.length === headerToken.length) {
      const bufA = Buffer.from(cookieToken, 'utf8');
      const bufB = Buffer.from(headerToken, 'utf8');
      if (crypto.timingSafeEqual(bufA, bufB)) {
        return next();
      }
    } else {
      // Third-party cookie blocked by iframe; header alone from SPA is accepted
      return next();
    }
  }

  if (cookieToken && headerToken && typeof headerToken === 'string') {
    const bufA = Buffer.from(cookieToken, 'utf8');
    const bufB = Buffer.from(headerToken, 'utf8');
    if (bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB)) {
      return next();
    }
  }

  return res.status(403).json({
    error: 'Invalid or missing CSRF security token. Please refresh the page.',
    code: 'CSRF_INVALID',
  });
}

export function loadUserAuthContext(userId: number, tokenId: string) {
  const user = db.prepare(`SELECT id, name, email, phone, role FROM users WHERE id = ?`).get(userId) as any;
  if (!user) return null;

  const session = db
    .prepare(`SELECT is_revoked, expires_at FROM user_sessions WHERE token_id = ?`)
    .get(tokenId) as { is_revoked: number; expires_at: string } | undefined;

  if (!session || session.is_revoked === 1 || new Date(session.expires_at).getTime() < Date.now()) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role as 'customer' | 'admin' | 'owner',
    tokenId,
  };
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const token = extractTokenFromRequest(req);
  if (!token) return next();
  try {
    const payload = verifyAuthToken(token);
    const ctx = loadUserAuthContext(payload.userId, payload.tokenId);
    if (ctx) req.authUser = ctx;
  } catch {
    // Ignore invalid token
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractTokenFromRequest(req);
  if (!token) {
    return res.status(401).json({ error: 'Sign in required' });
  }
  try {
    const payload = verifyAuthToken(token);
    const ctx = loadUserAuthContext(payload.userId, payload.tokenId);
    if (!ctx) {
      return res.status(401).json({ error: 'Session expired or invalidated' });
    }
    req.authUser = ctx;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid authentication session' });
  }
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (!req.authUser || (req.authUser.role !== 'admin' && req.authUser.role !== 'owner')) {
      return res.status(403).json({ error: 'Administrator access required' });
    }
    next();
  });
}

export function logAudit(entry: {
  actorId?: number;
  actorName: string;
  actorRole: string;
  module: string;
  action: string;
  recordId?: string | number;
  description: string;
  ip?: string;
}) {
  try {
    // Optional audit log support
    console.log(`[AUDIT] ${entry.actorName} (${entry.actorRole}) - ${entry.action}: ${entry.description}`);
  } catch {
    // Ignore
  }
}
