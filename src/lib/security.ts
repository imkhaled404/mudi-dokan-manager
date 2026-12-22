import { query } from './db';

/**
 * Extracts client IP safely from Vercel / reverse-proxy headers.
 */
export function getClientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return (req.headers.get('x-real-ip') || 'unknown').slice(0, 64);
}

/**
 * OWASP A01 / CSRF Defense-in-Depth: verifies same-origin on state-changing requests.
 */
export function verifySameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  const xfHost = req.headers.get('x-forwarded-host');
  if (!origin || (!host && !xfHost)) return true;
  try {
    const parsed = new URL(origin);
    if (host && parsed.host === host) return true;
    if (xfHost && parsed.host === xfHost.split(',')[0].trim()) return true;
    return false;
  } catch {
    return false;
  }
}

/**
 * OWASP A07 Brute-Force Protection:
 * Max 5 failed login attempts per IP+username within 15 minutes.
 */
export async function checkLoginRateLimit(
  ip: string,
  username: string
): Promise<{ allowed: boolean; retryMinutes?: number }> {
  const key = `${ip}:${username.toLowerCase()}`;
  const res = await query(
    `SELECT COUNT(*)::int AS cnt, MIN(attempted_at) AS oldest
     FROM login_attempts
     WHERE attempt_key = $1
       AND success = FALSE
       AND attempted_at > NOW() - INTERVAL '15 minutes'`,
    [key]
  );

  const cnt = Number(res.rows[0]?.cnt || 0);
  if (cnt >= 5) {
    const oldest = res.rows[0]?.oldest ? new Date(res.rows[0].oldest) : new Date();
    const unlockAt = oldest.getTime() + 15 * 60 * 1000;
    const mins = Math.max(1, Math.ceil((unlockAt - Date.now()) / 60000));
    return { allowed: false, retryMinutes: mins };
  }
  return { allowed: true };
}

export async function recordLoginAttempt(
  ip: string,
  username: string,
  success: boolean
): Promise<void> {
  const key = `${ip}:${username.toLowerCase()}`;
  await query(
    `INSERT INTO login_attempts (attempt_key, ip_address, username, success)
     VALUES ($1, $2, $3, $4)`,
    [key, ip, username.toLowerCase().slice(0, 64), success]
  );
  if (success) {
    await query(
      `DELETE FROM login_attempts WHERE attempt_key = $1 AND success = FALSE`,
      [key]
    );
  }
}

/**
 * OWASP A03 XSS Protection for base64 avatar images:
 * Only allows empty string or safe raster image data URIs (PNG/JPEG/WebP).
 */
export function isValidAvatarDataUrl(val: string): boolean {
  if (val === '') return true;
  if (val.length > 550_000) return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(val);
}

/**
 * OWASP A09 Security Audit Logging.
 */
export async function logAudit(params: {
  actorRole: 'super_admin' | 'shop' | 'anonymous';
  actorName: string;
  shopId?: number | null;
  action: string;
  detail?: string;
  ip?: string;
}): Promise<void> {
  try {
    await query(
      `INSERT INTO audit_logs (actor_role, actor_name, shop_id, action, detail, ip_address)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        params.actorRole,
        params.actorName.slice(0, 80),
        params.shopId ?? null,
        params.action.slice(0, 80),
        (params.detail || '').slice(0, 400),
        (params.ip || '').slice(0, 64),
      ]
    );
  } catch (err) {
    console.error('Audit log write failed:', err);
  }
}
