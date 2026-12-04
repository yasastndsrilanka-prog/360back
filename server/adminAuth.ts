import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import type { CmsUserAccount } from '../src/types/cms';

export type AdminRole = CmsUserAccount['role'];

export interface AdminTokenPayload {
  sub: string;
  email: string;
  fullName: string;
  role: AdminRole;
  isRootAdmin?: boolean;
  exp: number;
}

export interface AuthenticatedAdminRequest extends Request {
  adminUser?: AdminTokenPayload;
}

function getSessionSecret(): string {
  const configured = (process.env.CMS_SESSION_SECRET || '').trim();
  if (configured) return configured;
  const seed =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_URL ||
    process.env.CMS_ADMIN_PASSWORD ||
    process.env.CMS_ADMIN_PASSCODE ||
    '360-management-cms-default-session-seed';
  return crypto.createHash('sha256').update(`360-cms-session::${seed}`).digest('hex');
}

export function hashPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(plainPassword: string, storedHash: string): boolean {
  const parts = String(storedHash || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const derivedBuf = crypto.scryptSync(plainPassword, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function verifyConstantTimeString(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function getEnvAdminConfig(): { email: string; password: string } | null {
  const password = (process.env.CMS_ADMIN_PASSWORD || process.env.CMS_ADMIN_PASSCODE || '').trim();
  if (!password) return null;
  const email = (process.env.CMS_ADMIN_EMAIL || 'admin@360management.lk').trim().toLowerCase();
  return { email, password };
}

export function signAdminToken(payload: Omit<AdminTokenPayload, 'exp'>): string {
  const fullPayload: AdminTokenPayload = {
    ...payload,
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };
  const encodedPayload = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');

  const sigA = Buffer.from(providedSig, 'utf8');
  const sigB = Buffer.from(expectedSig, 'utf8');
  if (sigA.length !== sigB.length || !crypto.timingSafeEqual(sigA, sigB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as AdminTokenPayload;
    if (!parsed || !parsed.sub || !parsed.email || !parsed.role) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export const ADMIN_SESSION_COOKIE_NAME = 'cms_admin_session';

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function setAdminSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure || String(req.headers['x-forwarded-proto'] || '').toLowerCase().includes('https');
  const attrs = [
    `${ADMIN_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=86400',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
    ...(isHttps ? ['Secure'] : []),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearAdminSessionCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure || String(req.headers['x-forwarded-proto'] || '').toLowerCase().includes('https');
  const attrs = [
    `${ADMIN_SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
    ...(isHttps ? ['Secure'] : []),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function requireAdminAuth(allowedRoles?: AdminRole[]) {
  return (req: AuthenticatedAdminRequest, res: Response, next: NextFunction): void => {
    const authHeader = String(req.headers.authorization || '');
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const cookies = parseCookies(req.headers.cookie);
    const token = bearer || cookies[ADMIN_SESSION_COOKIE_NAME] || '';
    if (!token) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }

    const payload = verifyAdminToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }

    if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(payload.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action.' });
      return;
    }

    req.adminUser = payload;
    next();
  };
}
