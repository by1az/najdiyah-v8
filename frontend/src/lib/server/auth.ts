/**
 * Standalone sign-in for the Najdiyah site. Runs in the Next.js server functions on Netlify:
 * no Python backend and no local server. Accounts mirror backend/app/sample_data/seed_turaif.py.
 *
 * Configure on Netlify (Site configuration > Environment variables):
 *   AUTH_SECRET               long random string used to sign session tokens (set it in production)
 *   NAJDIYAH_DEMO_PASSWORD    password for the demo accounts (defaults to the repository seed password)
 */
import crypto from 'crypto';

export interface SessionUser {
  id: number;
  username: string;
  full_name: string;
  role: 'field_employee' | 'heritage_specialist' | 'supervisor' | 'admin';
  email: string;
}

export const USERS: SessionUser[] = [
  { id: 1, username: 'inspector_shouq', full_name: 'Eng. Shouq Al-Anazi', role: 'field_employee', email: 'shouq.field@najdiyah.heritage.sa' },
  { id: 3, username: 'specialist_bayader', full_name: 'Eng. Bayader Al-Gharbi', role: 'heritage_specialist', email: 'bayader.algharbi@najdiyah.heritage.sa' },
  { id: 5, username: 'supervisor_yara', full_name: 'Eng. Yara Al-Dokheen', role: 'supervisor', email: 'yara.supervisor@najdiyah.heritage.sa' },
  { id: 6, username: 'admin', full_name: 'Najdiyah System Administrator', role: 'admin', email: 'admin@najdiyah.heritage.sa' }
];

const SESSION_SECONDS = 60 * 60 * 24;

function secret(): string {
  return process.env.AUTH_SECRET || 'najdiyah-demo-secret-set-AUTH_SECRET-in-netlify';
}

function demoPassword(): string {
  return process.env.NAJDIYAH_DEMO_PASSWORD || 'Password123!';
}

function b64url(buf: Buffer | string): string {
  return Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function sign(data: string): string {
  return b64url(crypto.createHmac('sha256', secret()).update(data).digest());
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function authenticate(username: string, password: string): SessionUser | null {
  const user = USERS.find((u) => u.username === String(username).trim().toLowerCase());
  if (!user || !safeEqual(String(password), demoPassword())) return null;
  return user;
}

export function createToken(user: SessionUser): string {
  const payload = b64url(JSON.stringify({ sub: user.username, role: user.role, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS }));
  return `${payload}.${sign(payload)}`;
}

export function verifyToken(token?: string | null): SessionUser | null {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig || !safeEqual(sig, sign(payload))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return USERS.find((u) => u.username === data.sub) || null;
  } catch {
    return null;
  }
}

export const SESSION_COOKIE = 'najdiyah_session_token';
export const SESSION_MAX_AGE = SESSION_SECONDS;
