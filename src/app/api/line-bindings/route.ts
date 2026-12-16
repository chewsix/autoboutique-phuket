// src/app/api/line-bindings/route.ts
// API route to get and update LINE bindings for bookings

import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  ADMIN_COOKIE_NAME,
  resolveSessionSecret,
  verifySessionToken,
} from '@/server/adminAuth';
import {
  loadLineBindings,
  saveLineBindings,
  recordLineInteraction,
  getLastActiveLineUserId,
} from '@/utils/lineBindings';

const INTERNAL_API_SECRET = process.env.INTERNAL_API_SECRET;

async function isAuthorizedRequest(req: NextRequest): Promise<boolean> {
  const authHeader = req.headers.get('x-internal-secret');
  const hasValidSecret = Boolean(INTERNAL_API_SECRET && authHeader === INTERNAL_API_SECRET);
  if (hasValidSecret) return true;

  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const secret = resolveSessionSecret({
    adminSessionSecret: process.env.ADMIN_SESSION_SECRET,
    internalApiSecret: process.env.INTERNAL_API_SECRET,
    adminPin: process.env.ADMIN_PIN,
  });
  return verifySessionToken(token, secret);
}

export async function GET(req: NextRequest) {
  if (!(await isAuthorizedRequest(req))) {
    return NextResponse.json({ success: false, error: 'Unauthorized: Access forbidden' }, { status: 401 });
  }
  const store = loadLineBindings();
  return NextResponse.json({
    success: true,
    bindings: store,
    lastActiveUserId: getLastActiveLineUserId(),
  });
}

export async function POST(req: NextRequest) {
  if (!(await isAuthorizedRequest(req))) {
    return NextResponse.json({ success: false, error: 'Unauthorized: Access forbidden' }, { status: 401 });
  }
  try {
    const body = await req.json();
    const { bookingId, phone, customerName, lineUserId, action } = body;

    if (action === 'clear') {
      // Clear specific binding
      const store = loadLineBindings();
      let removed = false;
      if (bookingId && store.byBookingId[bookingId.toUpperCase()]) {
        delete store.byBookingId[bookingId.toUpperCase()];
        removed = true;
      }
      if (phone) {
        const cleanPhone = phone.replace(/[^0-9]/g, '');
        if (store.byPhone[cleanPhone]) {
          delete store.byPhone[cleanPhone];
          removed = true;
        }
      }
      saveLineBindings(store);
      return NextResponse.json({ success: true, message: removed ? 'Binding removed' : 'No binding found' });
    }

    const defaultAdminId = process.env.LINE_DEFAULT_USER_ID || process.env.LINE_ADMIN_USER_ID || '';
    const targetUserId = lineUserId || getLastActiveLineUserId() || defaultAdminId;

    if (!targetUserId) {
      return NextResponse.json(
        { success: false, error: 'No LINE User ID provided and no active LINE user found' },
        { status: 400 }
      );
    }

    const recorded = recordLineInteraction(targetUserId, {
      bookingId,
      phone,
      customerName,
      source: 'admin',
    });

    return NextResponse.json({
      success: true,
      message: `เชื่อมโยง LINE ${targetUserId.slice(0, 6)}... สำเร็จ`,
      entry: recorded,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
