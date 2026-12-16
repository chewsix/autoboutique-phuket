import { NextRequest, NextResponse } from 'next/server';
import { resolveCustomerLineUserId } from '@/utils/lineBindings';

// Internal secret to protect against external bot abuse
const INTERNAL_API_SECRET = process.env.INTERNAL_API_SECRET;
const APP_BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL || 'https://autoboutique-phuket.vercel.app').replace(/\/+$/, '');
const STUDIO_PHONE_DISPLAY = process.env.NEXT_PUBLIC_STUDIO_PHONE || '066 109 8306';
const STUDIO_PHONE_TEL = STUDIO_PHONE_DISPLAY.replace(/[^0-9+]/g, '') || '0661098306';

// Simple sliding window in-memory rate limiter (max 10 requests / 60 seconds per IP)
const rateLimitMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 10;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (rateLimitMap.get(ip) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);

  // ป้องกัน Memory โตไม่จำกัดเมื่อมี IP เข้ามาจำนวนมาก
  if (rateLimitMap.size > 1000) {
    for (const [key, list] of rateLimitMap.entries()) {
      if (list.every((t) => now - t >= RATE_LIMIT_WINDOW_MS)) {
        rateLimitMap.delete(key);
      }
    }
  }

  if (timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    rateLimitMap.set(ip, timestamps);
    return true;
  }

  timestamps.push(now);
  rateLimitMap.set(ip, timestamps);
  return false;
}

// Helper: แปลงค่าเป็น string ที่ปลอดภัยและไม่เป็นค่าว่าง (LINE Flex Message ห้ามส่ง text: "")
function safeString(value: unknown, fallback: string, maxLength = 200): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLength);
}

// Helper: แปลงค่าเป็นตัวเลขที่ปลอดภัย (ป้องกัน null/undefined/NaN ก่อนเรียก .toLocaleString())
function safeNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, value);
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return Math.max(0, parsed);
  }
  return fallback;
}

interface LineNotifyRequest {
  type?: 'booking_confirmed' | 'stage_update';
  bookingId?: unknown;
  customerName?: unknown;
  phone?: unknown;
  carInfo?: unknown;
  service?: unknown;
  timeSlot?: unknown;
  date?: unknown;
  paidAmount?: unknown;
  paymentMethod?: unknown;
  stageName?: unknown;
  stageNumber?: unknown;
  stagePhotoUrl?: unknown;
  lineUserId?: unknown;
}

export async function POST(req: NextRequest) {
  // 1. Origin & Secret Verification
  const authHeader = req.headers.get('x-internal-secret');
  const secFetchSite = req.headers.get('sec-fetch-site');
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');

  let isSameOrigin = secFetchSite === 'same-origin';
  if (!isSameOrigin && origin && host) {
    try {
      isSameOrigin = new URL(origin).host === host;
    } catch {
      isSameOrigin = false;
    }
  }

  const hasValidSecret = Boolean(INTERNAL_API_SECRET && authHeader === INTERNAL_API_SECRET);
  if (!hasValidSecret && !isSameOrigin) {
    return NextResponse.json({ success: false, error: 'Unauthorized: Access forbidden' }, { status: 401 });
  }

  // 2. IP Rate Limiting Guard
  const clientIp =
    req.headers.get('x-real-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    'default-client';

  if (isRateLimited(clientIp)) {
    return NextResponse.json(
      { success: false, error: 'Too many requests. Please wait before requesting another notification.' },
      { status: 429 }
    );
  }

  try {
    let body: LineNotifyRequest;
    try {
      body = (await req.json()) as LineNotifyRequest;
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid JSON payload' }, { status: 400 });
    }

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid request body' }, { status: 400 });
    }

    // 3. Strict Payload Sanitization & Validation
    const bookingId = typeof body.bookingId === 'string' ? body.bookingId.trim() : '';
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';

    if (!bookingId || bookingId.length > 64) {
      return NextResponse.json({ success: false, error: 'Invalid booking ID parameter' }, { status: 400 });
    }
    if (!customerName || customerName.length > 100) {
      return NextResponse.json({ success: false, error: 'Invalid customer name parameter' }, { status: 400 });
    }
    if (!phone || phone.length > 30) {
      return NextResponse.json({ success: false, error: 'Invalid phone number parameter' }, { status: 400 });
    }

    const type = body.type === 'stage_update' ? 'stage_update' : 'booking_confirmed';
    const carInfo = safeString(body.carInfo, 'รถยนต์ลูกค้า', 150);
    const service = safeString(body.service, 'ล้างรถพรีเมียม & ดูดฝุ่นภายใน', 150);
    const timeSlot = safeString(body.timeSlot, '-', 30);
    const date = safeString(body.date, '-', 30);
    const paidAmount = safeNumber(body.paidAmount, 0);
    const paymentMethod = safeString(body.paymentMethod, 'promptpay', 30);
    const stageName = safeString(body.stageName, 'รับรถ & ตรวจสภาพก่อนล้าง', 100);
    const stageNumber = Math.min(5, Math.max(1, Math.round(safeNumber(body.stageNumber, 1))));
    const rawLineUserId = typeof body.lineUserId === 'string' ? body.lineUserId.trim() : '';

    const channelAccessToken =
      process.env.LINE_CHANNEL_ACCESS_TOKEN ||
      process.env.LINE_ACCESS_TOKEN ||
      process.env.CHANNEL_ACCESS_TOKEN ||
      process.env.LINE_TOKEN ||
      '';

    const rawAdminIds = [
      process.env.LINE_ADMIN_USER_IDS,
      process.env.LINE_ADMIN_USER_ID,
      process.env.LINE_DEFAULT_USER_ID,
      process.env.LINE_USER_ID,
      process.env.LINE_TARGET_USER_ID,
    ]
      .filter(Boolean)
      .join(',');

    const adminUserIds = Array.from(
      new Set(
        rawAdminIds
          .split(',')
          .map((id) => id.trim())
          .filter((id) => id.length >= 10)
      )
    );

    const adminUserId = adminUserIds[0] || '';

    // Real customer LINE user ID (direct or auto-resolved from webhook bindings)
    const directUserId =
      rawLineUserId.startsWith('U') && rawLineUserId.length >= 20 ? rawLineUserId : undefined;
    const customerUserId = directUserId || resolveCustomerLineUserId(bookingId, phone);

    const isBookingConfirmed = type === 'booking_confirmed';
    const carDisplay = carInfo.includes(bookingId) ? carInfo : `${carInfo} (${bookingId})`;
    const paymentDisplay =
      paymentMethod === 'package'
        ? 'สิทธิ์แพ็คเกจ (฿0)'
        : `ชำระแล้ว ฿${paidAmount.toLocaleString('th-TH')}`;
    const appointmentDisplay = `${date} (${timeSlot} น.)`;

    const normalizedStage = stageName.toLowerCase();
    const isDone =
      stageName.includes('เสร็จ') ||
      stageName.includes('พร้อมรับรถ') ||
      normalizedStage.includes('ready') ||
      normalizedStage.includes('completed') ||
      stageNumber === 5;

    // Helper: Push message to LINE Messaging API with plain-text fallback
    const sendPush = async (to: string, flexMsg: Record<string, unknown>, fallbackText: string): Promise<boolean> => {
      try {
        const lineRes = await fetch('https://api.line.me/v2/bot/message/push', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${channelAccessToken}`,
          },
          body: JSON.stringify({
            to,
            messages: [flexMsg],
          }),
        });

        if (!lineRes.ok) {
          const errText = await lineRes.text();
          console.warn(`LINE push to ${to.slice(0, 5)}... rejected, using text fallback:`, errText);

          const fallbackRes = await fetch('https://api.line.me/v2/bot/message/push', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${channelAccessToken}`,
            },
            body: JSON.stringify({
              to,
              messages: [{ type: 'text', text: fallbackText }],
            }),
          });
          return fallbackRes.ok;
        }

        return true;
      } catch (err) {
        console.warn('LINE push exception:', err);
        return false;
      }
    };

    // Build Customer Flex Message Payload
    const customerFlexMessage = {
      type: 'flex',
      altText: isBookingConfirmed
        ? `✅ ยืนยันการจองคิวล้างรถสำเร็จ: ${carDisplay} (${date} เวลา ${timeSlot} น.)`
        : isDone
        ? `✨ [Autoboutique Phuket] ดำเนินการเสร็จสมบูรณ์ พร้อมส่งมอบรถยนต์: ${carDisplay}`
        : `🚗 [Autoboutique Phuket] กำลังดูแลรถยนต์ของท่าน: ${carDisplay}`,
      contents: {
        type: 'bubble',
        ...(!isBookingConfirmed
          ? {
              hero: {
                type: 'image',
                url: isDone
                  ? `${APP_BASE_URL}/status-ready.png`
                  : `${APP_BASE_URL}/status-in-progress.png`,
                size: 'full',
                aspectRatio: '16:9',
                aspectMode: 'cover',
              },
            }
          : {}),
        header: {
          type: 'box',
          layout: 'vertical',
          backgroundColor: '#121212',
          paddingAll: '16px',
          contents: [
            {
              type: 'text',
              text: 'AUTOBOUTIQUE PHUKET',
              weight: 'bold',
              color: isDone ? '#34D399' : '#38BDF8',
              size: 'xs',
            },
            {
              type: 'text',
              text: isBookingConfirmed
                ? '✅ ยืนยันการจองคิวล้างรถสำเร็จ!'
                : isDone
                ? '✨ ดำเนินการเสร็จสมบูรณ์ พร้อมส่งมอบรถยนต์'
                : '🚗 กำลังดูแลรถยนต์ของท่าน',
              weight: 'bold',
              color: '#FFFFFF',
              size: 'md',
              margin: 'sm',
            },
          ],
        },
        body: {
          type: 'box',
          layout: 'vertical',
          contents: [
            {
              type: 'text',
              text: carDisplay,
              weight: 'bold',
              size: 'md',
              color: '#121212',
              wrap: true,
            },
            {
              type: 'text',
              text: isDone ? 'สถานะ: ดำเนินการเสร็จสมบูรณ์ พร้อมส่งมอบรถยนต์' : 'สถานะ: กำลังดูแลรถยนต์ของท่าน',
              size: 'xs',
              color: isDone ? '#059669' : '#1D4ED8',
              weight: 'bold',
              margin: 'xs',
            },
            {
              type: 'box',
              layout: 'vertical',
              margin: 'md',
              backgroundColor: '#F8FAFC',
              cornerRadius: '8px',
              paddingAll: '12px',
              borderColor: '#E2E8F0',
              borderWidth: '1px',
              contents: isBookingConfirmed
                ? [
                    {
                      type: 'box',
                      layout: 'horizontal',
                      contents: [
                        { type: 'text', text: 'รหัสการจอง:', size: 'xs', color: '#64748B', flex: 4 },
                        { type: 'text', text: bookingId, size: 'xs', color: '#121212', weight: 'bold', align: 'end', flex: 5 },
                      ],
                    },
                    {
                      type: 'box',
                      layout: 'horizontal',
                      margin: 'sm',
                      contents: [
                        { type: 'text', text: 'วันนัดหมาย:', size: 'xs', color: '#64748B', flex: 4 },
                        { type: 'text', text: appointmentDisplay, size: 'xs', color: '#0284C7', weight: 'bold', align: 'end', flex: 5 },
                      ],
                    },
                    {
                      type: 'box',
                      layout: 'horizontal',
                      margin: 'sm',
                      contents: [
                        { type: 'text', text: 'ลูกค้า:', size: 'xs', color: '#64748B', flex: 4 },
                        { type: 'text', text: customerName, size: 'xs', color: '#121212', align: 'end', flex: 5 },
                      ],
                    },
                    {
                      type: 'box',
                      layout: 'horizontal',
                      margin: 'sm',
                      contents: [
                        { type: 'text', text: 'สถานะชำระเงิน:', size: 'xs', color: '#64748B', flex: 4 },
                        { type: 'text', text: paymentDisplay, size: 'xs', color: '#059669', weight: 'bold', align: 'end', flex: 5 },
                      ],
                    },
                  ]
                : [
                    {
                      type: 'box',
                      layout: 'horizontal',
                      contents: [
                        { type: 'text', text: 'สถานะงาน:', size: 'xs', color: '#64748B', flex: 4 },
                        {
                          type: 'text',
                          text: isDone ? '✨ เสร็จสมบูรณ์ พร้อมส่งมอบ' : '🚗 กำลังดูแลรถยนต์ของท่าน',
                          size: 'xs',
                          color: isDone ? '#059669' : '#0284C7',
                          weight: 'bold',
                          align: 'end',
                          flex: 5,
                        },
                      ],
                    },
                    {
                      type: 'text',
                      text: isDone
                        ? 'รถของท่านผ่านการตรวจ QC เรียบร้อย พร้อมให้ท่านมารับรถได้ทันทีครับ 🚗💨'
                        : 'รถของท่านกำลังอยู่ระหว่างการล้าง ดูดฝุ่น และทำความสะอาดอย่างประณีต ✨',
                      size: 'xs',
                      color: '#334155',
                      margin: 'sm',
                      wrap: true,
                    },
                    {
                      type: 'text',
                      text: `รหัสจอง: #${bookingId} • ${appointmentDisplay}`,
                      size: 'xxs',
                      color: '#94A3B8',
                      margin: 'sm',
                    },
                  ],
            },
          ],
        },
        footer: {
          type: 'box',
          layout: 'vertical',
          spacing: 'sm',
          contents: [
            {
              type: 'button',
              style: 'primary',
              color: '#1D4ED8',
              height: 'sm',
              action: {
                type: 'uri',
                label: '🔍 ตรวจสอบสถานะรถสด',
                uri: APP_BASE_URL,
              },
            },
            {
              type: 'button',
              style: 'secondary',
              height: 'sm',
              action: {
                type: 'uri',
                label: `📞 ติดต่อสตูดิโอ ${STUDIO_PHONE_DISPLAY}`,
                uri: `tel:${STUDIO_PHONE_TEL}`,
              },
            },
          ],
        },
      },
    };

    // Build Studio Admin Dispatch Flex Message (New Booking)
    const adminFlexMessage = {
      type: 'flex',
      altText: `🔔 [ผู้ดูแลสตูดิโอ] มีคิวจองใหม่: #${bookingId} (${carDisplay})`,
      contents: {
        type: 'bubble',
        ...(!isBookingConfirmed
          ? {
              hero: {
                type: 'image',
                url: isDone
                  ? `${APP_BASE_URL}/status-ready.png`
                  : `${APP_BASE_URL}/status-in-progress.png`,
                size: 'full',
                aspectRatio: '16:9',
                aspectMode: 'cover',
              },
            }
          : {}),
        header: {
          type: 'box',
          layout: 'vertical',
          backgroundColor: '#121212',
          paddingAll: '16px',
          contents: [
            {
              type: 'text',
              text: 'AUTOBOUTIQUE • STUDIO ADMIN ALERT',
              weight: 'bold',
              color: '#F59E0B',
              size: 'xs',
            },
            {
              type: 'text',
              text: '🔔 มีคิวจองใหม่เข้ามา!',
              weight: 'bold',
              color: '#FFFFFF',
              size: 'md',
              margin: 'sm',
            },
          ],
        },
        body: {
          type: 'box',
          layout: 'vertical',
          contents: [
            {
              type: 'text',
              text: carDisplay,
              weight: 'bold',
              size: 'md',
              color: '#121212',
              wrap: true,
            },
            {
              type: 'text',
              text: `บริการ: ${service}`,
              size: 'xs',
              color: '#1D4ED8',
              weight: 'bold',
              margin: 'xs',
              wrap: true,
            },
            {
              type: 'box',
              layout: 'vertical',
              margin: 'md',
              backgroundColor: '#F8FAFC',
              cornerRadius: '8px',
              paddingAll: '12px',
              borderColor: '#E2E8F0',
              borderWidth: '1px',
              contents: [
                {
                  type: 'box',
                  layout: 'horizontal',
                  contents: [
                    { type: 'text', text: 'รหัสการจอง:', size: 'xs', color: '#64748B', flex: 4 },
                    { type: 'text', text: bookingId, size: 'xs', color: '#121212', weight: 'bold', align: 'end', flex: 5 },
                  ],
                },
                {
                  type: 'box',
                  layout: 'horizontal',
                  margin: 'sm',
                  contents: [
                    { type: 'text', text: 'วันนัดหมาย:', size: 'xs', color: '#64748B', flex: 4 },
                    { type: 'text', text: appointmentDisplay, size: 'xs', color: '#0284C7', weight: 'bold', align: 'end', flex: 5 },
                  ],
                },
                {
                  type: 'box',
                  layout: 'horizontal',
                  margin: 'sm',
                  contents: [
                    { type: 'text', text: 'ลูกค้า:', size: 'xs', color: '#64748B', flex: 4 },
                    { type: 'text', text: `${customerName} (${phone})`, size: 'xs', color: '#121212', align: 'end', flex: 5, wrap: true },
                  ],
                },
                {
                  type: 'box',
                  layout: 'horizontal',
                  margin: 'sm',
                  contents: [
                    { type: 'text', text: 'ยอดชำระ:', size: 'xs', color: '#64748B', flex: 4 },
                    { type: 'text', text: paymentDisplay, size: 'xs', color: '#059669', weight: 'bold', align: 'end', flex: 5 },
                  ],
                },
                {
                  type: 'box',
                  layout: 'horizontal',
                  margin: 'sm',
                  contents: [
                    { type: 'text', text: 'LINE ลูกค้า:', size: 'xs', color: '#64748B', flex: 4 },
                    {
                      type: 'text',
                      text: customerUserId ? '🟢 ส่งเข้า LINE ลูกค้าแล้ว' : '⚪ ยังไม่ผูก LINE',
                      size: 'xs',
                      color: customerUserId ? '#059669' : '#D97706',
                      weight: 'bold',
                      align: 'end',
                      flex: 5,
                    },
                  ],
                },
              ],
            },
          ],
        },
        footer: {
          type: 'box',
          layout: 'vertical',
          spacing: 'sm',
          contents: [
            {
              type: 'button',
              style: 'primary',
              color: '#121212',
              height: 'sm',
              action: {
                type: 'uri',
                label: '📋 เปิดระบบบริหารสตูดิโอ',
                uri: APP_BASE_URL,
              },
            },
          ],
        },
      },
    };

    // Build Studio Admin Stage Update Flex Message
    const adminStageFlexMessage = {
      type: 'flex',
      altText: `🚗 อัปเดตสถานะรถ: ${carDisplay} (${stageName})`,
      contents: {
        type: 'bubble',
        ...(!isBookingConfirmed
          ? {
              hero: {
                type: 'image',
                url: isDone
                  ? `${APP_BASE_URL}/status-ready.png`
                  : `${APP_BASE_URL}/status-in-progress.png`,
                size: 'full',
                aspectRatio: '16:9',
                aspectMode: 'cover',
              },
            }
          : {}),
        header: {
          type: 'box',
          layout: 'vertical',
          backgroundColor: '#121212',
          paddingAll: '16px',
          contents: [
            {
              type: 'text',
              text: 'AUTOBOUTIQUE • อัปเดตสถานะงาน',
              weight: 'bold',
              color: '#38BDF8',
              size: 'xs',
            },
            {
              type: 'text',
              text: `🚗 ขั้นตอนที่ ${stageNumber}/5: ${stageName}`,
              weight: 'bold',
              color: '#FFFFFF',
              size: 'md',
              margin: 'sm',
              wrap: true,
            },
          ],
        },
        body: {
          type: 'box',
          layout: 'vertical',
          contents: [
            {
              type: 'text',
              text: carDisplay,
              weight: 'bold',
              size: 'md',
              color: '#121212',
              wrap: true,
            },
            {
              type: 'text',
              text: `ลูกค้า: ${customerName} (${phone})`,
              size: 'xs',
              color: '#64748B',
              margin: 'xs',
            },
            {
              type: 'box',
              layout: 'vertical',
              margin: 'md',
              backgroundColor: '#F8FAFC',
              cornerRadius: '8px',
              paddingAll: '12px',
              borderColor: '#E2E8F0',
              borderWidth: '1px',
              contents: [
                {
                  type: 'box',
                  layout: 'horizontal',
                  contents: [
                    { type: 'text', text: 'รหัสการจอง:', size: 'xs', color: '#64748B', flex: 4 },
                    { type: 'text', text: bookingId, size: 'xs', color: '#121212', weight: 'bold', align: 'end', flex: 5 },
                  ],
                },
                {
                  type: 'box',
                  layout: 'horizontal',
                  margin: 'sm',
                  contents: [
                    { type: 'text', text: 'ขั้นตอนงาน:', size: 'xs', color: '#64748B', flex: 4 },
                    { type: 'text', text: `ขั้นที่ ${stageNumber}/5`, size: 'xs', color: '#0284C7', weight: 'bold', align: 'end', flex: 5 },
                  ],
                },
                {
                  type: 'box',
                  layout: 'horizontal',
                  margin: 'sm',
                  contents: [
                    { type: 'text', text: 'ชื่อขั้นตอน:', size: 'xs', color: '#64748B', flex: 4 },
                    { type: 'text', text: stageName, size: 'xs', color: '#059669', weight: 'bold', align: 'end', flex: 5 },
                  ],
                },
                {
                  type: 'box',
                  layout: 'horizontal',
                  margin: 'sm',
                  contents: [
                    { type: 'text', text: 'วันนัดหมาย:', size: 'xs', color: '#64748B', flex: 4 },
                    { type: 'text', text: appointmentDisplay, size: 'xs', color: '#121212', align: 'end', flex: 5 },
                  ],
                },
                {
                  type: 'box',
                  layout: 'horizontal',
                  margin: 'sm',
                  contents: [
                    { type: 'text', text: 'สถานะการส่ง:', size: 'xs', color: '#64748B', flex: 4 },
                    {
                      type: 'text',
                      text: customerUserId ? '🟢 ส่งเข้า LINE ลูกค้าแล้ว' : '📢 แจ้งเตือนเฉพาะสตูดิโอ',
                      size: 'xs',
                      color: customerUserId ? '#059669' : '#D97706',
                      weight: 'bold',
                      align: 'end',
                      flex: 5,
                    },
                  ],
                },
              ],
            },
          ],
        },
        footer: {
          type: 'box',
          layout: 'vertical',
          spacing: 'sm',
          contents: [
            {
              type: 'button',
              style: 'primary',
              color: '#1D4ED8',
              height: 'sm',
              action: {
                type: 'uri',
                label: '🔍 ตรวจสอบสถานะรถสด',
                uri: APP_BASE_URL,
              },
            },
          ],
        },
      },
    };

    let customerSent = false;
    let adminSent = false;

    // Delivery Flow via LINE Messaging API
    if (channelAccessToken) {
      if (isBookingConfirmed) {
        if (customerUserId) {
          const custText = `✅ [Autoboutique Phuket] ยืนยันการจองคิวสำเร็จ!\n🚗 รถยนต์: ${carInfo}\n👤 ลูกค้า: ${customerName}\n📅 นัดหมาย: ${appointmentDisplay}\n💰 ยอดชำระ: ${paymentDisplay}\n🔖 รหัสจอง: #${bookingId}`;
          customerSent = await sendPush(customerUserId, customerFlexMessage, custText);
        }

        if (adminUserIds.length > 0) {
          const adminText = `🔔 [แจ้งเตือนสตูดิโอ] มีคิวจองใหม่ #${bookingId}\n🚗 รถยนต์: ${carInfo}\n👤 ลูกค้า: ${customerName} (${phone})\n📅 นัดหมาย: ${appointmentDisplay}\n💰 ยอดชำระ: ${paymentDisplay}\n📱 LINE ลูกค้า: ${customerUserId ? 'ส่งแจ้งเตือนลูกค้าแล้ว' : 'ยังไม่ผูก LINE'}`;
          const results = await Promise.all(adminUserIds.map((id) => sendPush(id, adminFlexMessage, adminText)));
          adminSent = results.some(Boolean);
        }
      } else {
        if (customerUserId) {
          const stageText = isDone
            ? `✨ [Autoboutique Phuket] ดำเนินการเสร็จสมบูรณ์ พร้อมส่งมอบรถยนต์\n🚗 รถยนต์: ${carInfo}\n👤 คุณ: ${customerName}\n🔖 รหัสจอง: #${bookingId}\nสามารถติดต่อรับรถที่สตูดิโอได้ทันทีครับ 🚗💨`
            : `🚗 [Autoboutique Phuket] กำลังดูแลรถยนต์ของท่าน\n🚗 รถยนต์: ${carInfo}\n👤 คุณ: ${customerName}\n🔖 รหัสจอง: #${bookingId}\nเจ้าหน้าที่กำลังทำความสะอาดและดูแลอย่างประณีตครับ ✨`;
          customerSent = await sendPush(customerUserId, customerFlexMessage, stageText);
        }

        if (adminUserIds.length > 0) {
          const adminStageText = `🚗 [Autoboutique Phuket] อัปเดตสถานะรถสด!\nทะเบียน/รถ: ${carInfo} (#${bookingId})\n👤 ลูกค้า: ${customerName} (${phone})\n📍 ขั้นตอนที่ ${stageNumber}/5: ${stageName}\n📱 ลูกค้า: ${customerUserId ? 'ส่งแจ้งเตือนลูกค้าแล้ว' : 'ยังไม่ผูก LINE'}\n🌐 เช็กสถานะสด: ${APP_BASE_URL}`;
          const results = await Promise.all(adminUserIds.map((id) => sendPush(id, adminStageFlexMessage, adminStageText)));
          adminSent = results.some(Boolean);
        }
      }
    }

    return NextResponse.json({
      success: true,
      delivered: customerSent || adminSent,
      deliveredToCustomer: customerSent,
      deliveredToAdmin: adminSent,
      adminRecipientsCount: adminUserIds.length,
      customerUserId: customerUserId ? `${customerUserId.slice(0, 4)}...${customerUserId.slice(-4)}` : null,
      adminUserId: adminUserId ? `${adminUserId.slice(0, 4)}...${adminUserId.slice(-4)}` : null,
      message: customerSent
        ? 'ส่งแจ้งเตือนถึง LINE ลูกค้าและสตูดิโอเรียบร้อย'
        : adminSent
        ? 'ส่งแจ้งเตือนเข้าผู้ดูแลสตูดิโอเรียบร้อย (ลูกค้ายังไม่ได้ผูก LINE)'
        : 'บันทึกข้อมูลเรียบร้อย',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error sending LINE message:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Internal Server Error',
      },
      { status: 500 }
    );
  }
}
