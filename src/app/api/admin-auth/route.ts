import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_TTL_SECONDS,
  createSessionToken,
  resolveSessionSecret,
  verifyAdminPin,
  verifySessionToken,
} from '@/server/adminAuth';

const WINDOW_MS = 60 * 1000;
const MAX_FAILED_ATTEMPTS = 10;
const failedAttempts = new Map<string, number[]>();

function getClientIp(req: NextRequest): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
}

function recentFailures(ip: string, now: number): number[] {
  const list = (failedAttempts.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  failedAttempts.set(ip, list);
  return list;
}

function adminPinEnv(): string | undefined {
  return process.env.ADMIN_PIN || process.env.NEXT_PUBLIC_ADMIN_PIN;
}

function sessionSecret(): string {
  return resolveSessionSecret({
    adminSessionSecret: process.env.ADMIN_SESSION_SECRET,
    internalApiSecret: process.env.INTERNAL_API_SECRET,
    adminPin: adminPinEnv(),
  });
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const now = Date.now();
  const failures = recentFailures(ip, now);
  if (failures.length >= MAX_FAILED_ATTEMPTS) {
    return NextResponse.json(
      { success: false, error: 'พยายามเข้ารหัสแอดมินผิดหลายครั้งเกินไป กรุณารอประมาณ 1 นาที แล้วลองใหม่อีกครั้ง' },
      { status: 429 }
    );
  }

  let pin: unknown;
  try {
    const body = await req.json();
    pin = body?.pin;
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  if (!verifyAdminPin(pin, adminPinEnv())) {
    failures.push(now);
    return NextResponse.json(
      { success: false, error: 'รหัสแอดมินไม่ถูกต้อง' },
      { status: 401 }
    );
  }

  failedAttempts.delete(ip);
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE_NAME, createSessionToken(sessionSecret(), now), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: ADMIN_SESSION_TTL_SECONDS,
  });
  return NextResponse.json({ success: true });
}

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const authenticated = verifySessionToken(token, sessionSecret());
  return NextResponse.json({ authenticated });
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE_NAME);
  return NextResponse.json({ success: true });
}
