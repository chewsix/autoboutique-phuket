import crypto from 'crypto';

export const ADMIN_COOKIE_NAME = 'ab_admin_session';
export const ADMIN_SESSION_TTL_SECONDS = 8 * 60 * 60;

const DEV_FALLBACK_PINS = ['8888', '1234'];
const DEV_FALLBACK_SECRET = 'dev-only-insecure-secret-change-me';

export function resolveAdminPins(envPin?: string | null): string[] {
  const raw = (envPin ?? '').trim();
  if (!raw) return [...DEV_FALLBACK_PINS];
  return raw
    .split(',')
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

function digestOf(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

export function verifyAdminPin(pin: unknown, envPin?: string | null): boolean {
  if (!pin || typeof pin !== 'string') return false;
  const cleanPin = pin.trim();
  if (!cleanPin) return false;
  const cleanDigest = digestOf(cleanPin);
  return resolveAdminPins(envPin).some((candidate) =>
    crypto.timingSafeEqual(cleanDigest, digestOf(candidate))
  );
}

export function resolveSessionSecret(source: {
  adminSessionSecret?: string | null;
  internalApiSecret?: string | null;
  adminPin?: string | null;
} = {}): string {
  const secret =
    source.adminSessionSecret?.trim() ||
    source.internalApiSecret?.trim() ||
    source.adminPin?.trim() ||
    '';
  return secret.length >= 16 ? secret : DEV_FALLBACK_SECRET;
}

function sign(expiresAtMs: number, secret: string): string {
  return crypto.createHmac('sha256', secret).update(String(expiresAtMs)).digest('hex');
}

export function createSessionToken(secret: string, nowMs: number = Date.now()): string {
  const expiresAtMs = nowMs + ADMIN_SESSION_TTL_SECONDS * 1000;
  return `${expiresAtMs}.${sign(expiresAtMs, secret)}`;
}

export function verifySessionToken(
  token: unknown,
  secret: string,
  nowMs: number = Date.now()
): boolean {
  if (!token || typeof token !== 'string') return false;
  const [expPart, sigPart] = token.split('.');
  if (!expPart || !sigPart) return false;
  const expiresAtMs = Number(expPart);
  if (!Number.isFinite(expiresAtMs) || expiresAtMs <= nowMs) return false;
  const expected = Buffer.from(sign(expiresAtMs, secret), 'utf8');
  const actual = Buffer.from(sigPart, 'utf8');
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}
