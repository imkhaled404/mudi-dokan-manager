import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { query } from './db';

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
  tokenVersion?: number;
  impersonatingShopId?: number | null;
  exp: number;
}

export function signSession(payload: Omit<SessionPayload, 'exp'>): string {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7, // 7 days (tighter OWASP session lifetime)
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
    if (!parsed.role) {
      return {
        role: 'shop',
        userId: parsed.userId,
        shopId: parsed.userId,
        username: parsed.username,
        tokenVersion: 1,
        exp: parsed.exp,
      };
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Verifies session signature AND checks DB token_version + account status
 * so password changes or shop suspension revoke all old sessions immediately.
 */
export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  try {
    if (payload.role === 'super_admin') {
      const res = await query(
        'SELECT token_version FROM super_admins WHERE id = $1 LIMIT 1',
        [payload.userId]
      );
      if (res.rows.length === 0) return null;
      const dbVer = Number(res.rows[0].token_version || 1);
      if (payload.tokenVersion && payload.tokenVersion !== dbVer) return null;
      return payload;
    }

    const shopId = payload.shopId || payload.userId;
    const res = await query(
      'SELECT status, token_version FROM shop_settings WHERE id = $1 LIMIT 1',
      [shopId]
    );
    if (res.rows.length === 0) return null;
    if (res.rows[0].status === 'suspended') return null;
    const dbVer = Number(res.rows[0].token_version || 1);
    if (payload.tokenVersion && payload.tokenVersion !== dbVer) return null;
    return payload;
  } catch {
    return null;
  }
}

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
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
