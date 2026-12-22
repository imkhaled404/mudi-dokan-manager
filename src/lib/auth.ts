import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';

export const SESSION_COOKIE = 'mudi_session';

function getSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    crypto
      .createHash('sha256')
      .update(process.env.DATABASE_URL || 'mudi-dokan-manager-fallback-key')
      .digest('hex')
  );
}

export interface SessionPayload {
  role: 'super_admin' | 'shop';
  userId: number;
  username: string;
  shopId?: number;
  impersonatingShopId?: number | null;
  exp: number;
}

export function signSession(payload: Omit<SessionPayload, 'exp'>): string {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 14, // 14 days
  };
  const data = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', getSecret()).update(data).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    // Backwards compatibility with any pre-SaaS cookie
    if (!parsed.role) {
      return {
        role: 'shop',
        userId: parsed.userId,
        shopId: parsed.userId,
        username: parsed.username,
        exp: parsed.exp,
      };
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

/**
 * Resolves the active shop tenant ID for shop endpoints.
 * Works for normal shop owners AND for Super Admin when impersonating a shop.
 */
export async function getActiveShopSession(): Promise<{
  shopId: number;
  isImpersonating: boolean;
  session: SessionPayload;
} | null> {
  const session = await getSession();
  if (!session) return null;
  if (session.role === 'shop' && session.shopId) {
    return { shopId: session.shopId, isImpersonating: false, session };
  }
  if (session.role === 'super_admin' && session.impersonatingShopId) {
    return {
      shopId: session.impersonatingShopId,
      isImpersonating: true,
      session,
    };
  }
  return null;
}

export async function getSuperAdminSession(): Promise<SessionPayload | null> {
  const session = await getSession();
  if (!session || session.role !== 'super_admin') return null;
  return session;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
