import { NextRequest, NextResponse } from 'next/server';
import { resolveCustomerLineUserId, getLastActiveLineUserId } from '@/utils/lineBindings';

// Internal secret to protect against external bot abuse
const INTERNAL_API_SECRET = process.env.INTERNAL_API_SECRET;

// Simple sliding window in-memory rate limiter (max 10 requests / 60 seconds per IP)
const rateLimitMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 10;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (rateLimitMap.get(ip) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    return true;
  }
  timestamps.push(now);
  rateLimitMap.set(ip, timestamps);
  return false;
}

interface LineNotifyRequest {
  type?: 'booking_confirmed' | 'stage_update';
  bookingId: string;
  customerName: string;
  phone: string;
  carInfo: string;
  service: string;
  timeSlot: string;
  date: string;
  paidAmount?: number;
  paymentMethod?: string;
  stageName?: string;
  stageNumber?: number;
  stagePhotoUrl?: string;
  lineUserId?: string;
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

  if (INTERNAL_API_SECRET && !hasValidSecret && !isSameOrigin) {
    return NextResponse.json({ success: false, error: 'Unauthorized: Access forbidden' }, { status: 401 });
  }

  // 2. IP Rate Limiting Guard
  const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'default-client';
  if (isRateLimited(clientIp)) {
    return NextResponse.json(
      { success: false, error: 'Too many requests. Please wait before requesting another notification.' },
      { status: 429 }
    );
  }

  try {
    const body: LineNotifyRequest = await req.json();
    const {
      type = 'booking_confirmed',
      bookingId,
      customerName,
      phone,
      carInfo = '',
      service = '',
      timeSlot = '',
      date = '',
      paidAmount = 0,
      paymentMethod = 'promptpay',
      stageName = 'Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸Â£Ã Â¸â€“ & Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¸ÂªÃ Â¸Â Ã Â¸Â²Ã Â¸Å¾Ã Â¸ÂÃ Â¹Ë†Ã Â¸Â­Ã Â¸â„¢Ã Â¸Â¥Ã Â¹â€°Ã Â¸Â²Ã Â¸â€¡',
      stageNumber = 1,
      lineUserId,
    } = body;

    // 3. Strict Payload Sanitization & Validation
    if (!bookingId || typeof bookingId !== 'string' || bookingId.length > 64) {
      return NextResponse.json({ success: false, error: 'Invalid booking ID parameter' }, { status: 400 });
    }
    if (!customerName || typeof customerName !== 'string' || customerName.length > 100) {
      return NextResponse.json({ success: false, error: 'Invalid customer name parameter' }, { status: 400 });
    }
    if (!phone || typeof phone !== 'string' || phone.length > 30) {
      return NextResponse.json({ success: false, error: 'Invalid phone number parameter' }, { status: 400 });
    }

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

    // Real customer LINE user ID (direct, auto-resolved from webhook cache, or active tester session)
    const directUserId =
      lineUserId && typeof lineUserId === 'string' && lineUserId.trim().startsWith('U') && lineUserId.trim().length >= 20
        ? lineUserId.trim()
        : undefined;

    const customerUserId =
      directUserId ||
      resolveCustomerLineUserId(bookingId, phone);

    const lineNotifyToken =
      process.env.LINE_NOTIFY_TOKEN ||
      process.env.LINE_NOTIFY_ACCESS_TOKEN;

    const isBookingConfirmed = type === 'booking_confirmed';
    const carDisplay = carInfo.includes(bookingId) ? carInfo : `${carInfo} (${bookingId})`;

    // Helper: Push message to LINE
    const sendPush = async (to: string, flexMsg: any, fallbackText: string) => {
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

    const isDone = stageName.includes('Ã Â¹â‚¬Ã Â¸ÂªÃ Â¸Â£Ã Â¹â€¡Ã Â¸Ë†') || stageName.includes('Ã Â¸Å¾Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¡Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸Â£Ã Â¸â€“') || stageName.includes('ready') || stageNumber === 5;
    const isWashing = stageName.includes('Ã Â¸â€Ã Â¸Â³Ã Â¹â‚¬Ã Â¸â„¢Ã Â¸Â´Ã Â¸â„¢') || stageName.includes('progress') || stageNumber < 5;

    // Build Customer Flex Message Payload (Bubble format - Clean executive card)
    const customerFlexMessage = {
      type: 'flex',
      altText: isBookingConfirmed
        ? `Ã¢Å“â€¦ Ã Â¸Â¢Ã Â¸Â·Ã Â¸â„¢Ã Â¸Â¢Ã Â¸Â±Ã Â¸â„¢Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸â€žÃ Â¸Â´Ã Â¸Â§Ã Â¸Â¥Ã Â¹â€°Ã Â¸Â²Ã Â¸â€¡Ã Â¸Â£Ã Â¸â€“Ã Â¸ÂªÃ Â¸Â³Ã Â¹â‚¬Ã Â¸Â£Ã Â¹â€¡Ã Â¸Ë†: ${carDisplay} (${date} Ã Â¹â‚¬Ã Â¸Â§Ã Â¸Â¥Ã Â¸Â² ${timeSlot} Ã Â¸â„¢.)`
        : isDone
        ? `Ã¢Å“Â¨ [Autoboutique Phuket] Ã Â¸Å¾Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¡Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸Â£Ã Â¸â€“: ${carDisplay}`
        : `Ã°Å¸Å¡â€” [Autoboutique Phuket] Ã Â¸ÂÃ Â¸Â³Ã Â¸Â¥Ã Â¸Â±Ã Â¸â€¡Ã Â¸â€Ã Â¸Â³Ã Â¹â‚¬Ã Â¸â„¢Ã Â¸Â´Ã Â¸â„¢Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£: ${carDisplay}`,
      contents: {
        type: 'bubble',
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
                ? 'Ã¢Å“â€¦ Ã Â¸Â¢Ã Â¸Â·Ã Â¸â„¢Ã Â¸Â¢Ã Â¸Â±Ã Â¸â„¢Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸â€žÃ Â¸Â´Ã Â¸Â§Ã Â¸Â¥Ã Â¹â€°Ã Â¸Â²Ã Â¸â€¡Ã Â¸Â£Ã Â¸â€“Ã Â¸ÂªÃ Â¸Â³Ã Â¹â‚¬Ã Â¸Â£Ã Â¹â€¡Ã Â¸Ë†!'
                : isDone
                ? 'Ã¢Å“Â¨ Ã Â¸Å¾Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¡Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸Â£Ã Â¸â€“'
                : 'Ã°Å¸Å¡â€” Ã Â¸ÂÃ Â¸Â³Ã Â¸Â¥Ã Â¸Â±Ã Â¸â€¡Ã Â¸â€Ã Â¸Â³Ã Â¹â‚¬Ã Â¸â„¢Ã Â¸Â´Ã Â¸â„¢Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£',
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
            },
            {
              type: 'text',
              text: isDone ? 'Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°: Ã Â¸Å¾Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¡Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸Â£Ã Â¸â€“' : 'Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°: Ã Â¸ÂÃ Â¸Â³Ã Â¸Â¥Ã Â¸Â±Ã Â¸â€¡Ã Â¸â€Ã Â¸Â³Ã Â¹â‚¬Ã Â¸â„¢Ã Â¸Â´Ã Â¸â„¢Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£',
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
                        { type: 'text', text: 'Ã Â¸Â£Ã Â¸Â«Ã Â¸Â±Ã Â¸ÂªÃ Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡:', size: 'xs', color: '#64748B', flex: 4 },
                        { type: 'text', text: bookingId, size: 'xs', color: '#121212', weight: 'bold', align: 'end', flex: 5 },
                      ],
                    },
                    {
                      type: 'box',
                      layout: 'horizontal',
                      margin: 'sm',
                      contents: [
                        { type: 'text', text: 'Ã Â¸Â§Ã Â¸Â±Ã Â¸â„¢Ã Â¸â„¢Ã Â¸Â±Ã Â¸â€Ã Â¸Â«Ã Â¸Â¡Ã Â¸Â²Ã Â¸Â¢:', size: 'xs', color: '#64748B', flex: 4 },
                        { type: 'text', text: `${date} (${timeSlot} Ã Â¸â„¢.)`, size: 'xs', color: '#0284C7', weight: 'bold', align: 'end', flex: 5 },
                      ],
                    },
                    {
                      type: 'box',
                      layout: 'horizontal',
                      margin: 'sm',
                      contents: [
                        { type: 'text', text: 'Ã Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²:', size: 'xs', color: '#64748B', flex: 4 },
                        { type: 'text', text: customerName, size: 'xs', color: '#121212', align: 'end', flex: 5 },
                      ],
                    },
                    {
                      type: 'box',
                      layout: 'horizontal',
                      margin: 'sm',
                      contents: [
                        { type: 'text', text: 'Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°Ã Â¸Å Ã Â¸Â³Ã Â¸Â£Ã Â¸Â°Ã Â¹â‚¬Ã Â¸â€¡Ã Â¸Â´Ã Â¸â„¢:', size: 'xs', color: '#64748B', flex: 4 },
                        {
                          type: 'text',
                          text: paymentMethod === 'package' ? 'Ã Â¸ÂªÃ Â¸Â´Ã Â¸â€”Ã Â¸ËœÃ Â¸Â´Ã Â¹Å’Ã Â¹ÂÃ Â¸Å¾Ã Â¹â€¡Ã Â¸â€žÃ Â¹â‚¬Ã Â¸ÂÃ Â¸Ë† (Ã Â¸Â¿0)' : `Ã Â¸Å Ã Â¸Â³Ã Â¸Â£Ã Â¸Â°Ã Â¹ÂÃ Â¸Â¥Ã Â¹â€°Ã Â¸Â§ Ã Â¸Â¿${paidAmount.toLocaleString()}`,
                          size: 'xs',
                          color: '#059669',
                          weight: 'bold',
                          align: 'end',
                          flex: 5,
                        },
                      ],
                    },
                  ]
                : [
                    {
                      type: 'box',
                      layout: 'horizontal',
                      contents: [
                        { type: 'text', text: 'Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°Ã Â¸â€¡Ã Â¸Â²Ã Â¸â„¢:', size: 'xs', color: '#64748B', flex: 4 },
                        {
                          type: 'text',
                          text: isDone ? 'Ã¢Å“Â¨ Ã Â¸Å¾Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¡Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸Â£Ã Â¸â€“' : 'Ã°Å¸Å¡â€” Ã Â¸ÂÃ Â¸Â³Ã Â¸Â¥Ã Â¸Â±Ã Â¸â€¡Ã Â¸â€Ã Â¸Â³Ã Â¹â‚¬Ã Â¸â„¢Ã Â¸Â´Ã Â¸â„¢Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£',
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
                        ? 'Ã Â¸Â£Ã Â¸â€“Ã Â¸â€šÃ Â¸Â­Ã Â¸â€¡Ã Â¸â€”Ã Â¹Ë†Ã Â¸Â²Ã Â¸â„¢Ã Â¸Å“Ã Â¹Ë†Ã Â¸Â²Ã Â¸â„¢Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë† QC Ã Â¹â‚¬Ã Â¸Â£Ã Â¸ÂµÃ Â¸Â¢Ã Â¸Å¡Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¢ Ã Â¸Å¾Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¡Ã Â¹Æ’Ã Â¸Â«Ã Â¹â€°Ã Â¸â€”Ã Â¹Ë†Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â¡Ã Â¸Â²Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸Â£Ã Â¸â€“Ã Â¹â€žÃ Â¸â€Ã Â¹â€°Ã Â¸â€”Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€”Ã Â¸ÂµÃ Â¸â€žÃ Â¸Â£Ã Â¸Â±Ã Â¸Å¡ Ã°Å¸Å¡â€”Ã°Å¸â€™Â¨'
                        : 'Ã Â¸Â£Ã Â¸â€“Ã Â¸â€šÃ Â¸Â­Ã Â¸â€¡Ã Â¸â€”Ã Â¹Ë†Ã Â¸Â²Ã Â¸â„¢Ã Â¸ÂÃ Â¸Â³Ã Â¸Â¥Ã Â¸Â±Ã Â¸â€¡Ã Â¸Â­Ã Â¸Â¢Ã Â¸Â¹Ã Â¹Ë†Ã Â¸Â£Ã Â¸Â°Ã Â¸Â«Ã Â¸Â§Ã Â¹Ë†Ã Â¸Â²Ã Â¸â€¡Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸Â¥Ã Â¹â€°Ã Â¸Â²Ã Â¸â€¡ Ã Â¸â€Ã Â¸Â¹Ã Â¸â€Ã Â¸ÂÃ Â¸Â¸Ã Â¹Ë†Ã Â¸â„¢ Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸â€”Ã Â¸Â³Ã Â¸â€žÃ Â¸Â§Ã Â¸Â²Ã Â¸Â¡Ã Â¸ÂªÃ Â¸Â°Ã Â¸Â­Ã Â¸Â²Ã Â¸â€Ã Â¸Â­Ã Â¸Â¢Ã Â¹Ë†Ã Â¸Â²Ã Â¸â€¡Ã Â¸â€ºÃ Â¸Â£Ã Â¸Â°Ã Â¸â€œÃ Â¸ÂµÃ Â¸â€¢ Ã¢Å“Â¨',
                      size: 'xs',
                      color: '#334155',
                      margin: 'xs',
                    },
                    {
                      type: 'text',
                      text: `Ã Â¸Â£Ã Â¸Â«Ã Â¸Â±Ã Â¸ÂªÃ Â¸Ë†Ã Â¸Â­Ã Â¸â€¡: #${bookingId} Ã¢â‚¬Â¢ Ã Â¸Â§Ã Â¸Â±Ã Â¸â„¢Ã Â¸â„¢Ã Â¸ÂµÃ Â¹â€° (${timeSlot} Ã Â¸â„¢.)`,
                      size: 'xxs',
                      color: '#94A3B8',
                      margin: 'xs',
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
                label: 'Ã°Å¸â€Â Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¸ÂªÃ Â¸Â­Ã Â¸Å¡Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°Ã Â¸Â£Ã Â¸â€“Ã Â¸ÂªÃ Â¸â€',
                uri: 'https://autoboutique-phuket.vercel.app/',
              },
            },
            {
              type: 'button',
              style: 'secondary',
              height: 'sm',
              action: {
                type: 'uri',
                label: 'Ã°Å¸â€œÅ¾ Ã Â¸â€¢Ã Â¸Â´Ã Â¸â€Ã Â¸â€¢Ã Â¹Ë†Ã Â¸Â­Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­ 066 109 8306',
                uri: 'tel:0661098306',
              },
            },
          ],
        },
      },
    };

    // Build Studio Admin Dispatch Flex Message (Clear distinction for studio owner)
    const adminFlexMessage = {
      type: 'flex',
      altText: `Ã°Å¸â€â€ [Ã Â¸Å“Ã Â¸Â¹Ã Â¹â€°Ã Â¸â€Ã Â¸Â¹Ã Â¹ÂÃ Â¸Â¥Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­] Ã Â¸Â¡Ã Â¸ÂµÃ Â¸â€žÃ Â¸Â´Ã Â¸Â§Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¹Æ’Ã Â¸Â«Ã Â¸Â¡Ã Â¹Ë†: #${bookingId} (${carDisplay})`,
      contents: {
        type: 'bubble',
        header: {
          type: 'box',
          layout: 'vertical',
          backgroundColor: '#121212',
          paddingAll: '16px',
          contents: [
            {
              type: 'text',
              text: 'AUTOBOUTIQUE Ã¢â‚¬Â¢ STUDIO ADMIN ALERT',
              weight: 'bold',
              color: '#F59E0B',
              size: 'xs',
            },
            {
              type: 'text',
              text: 'Ã°Å¸â€â€ Ã Â¸Â¡Ã Â¸ÂµÃ Â¸â€žÃ Â¸Â´Ã Â¸Â§Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¹Æ’Ã Â¸Â«Ã Â¸Â¡Ã Â¹Ë†Ã Â¹â‚¬Ã Â¸â€šÃ Â¹â€°Ã Â¸Â²Ã Â¸Â¡Ã Â¸Â²!',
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
            },
            {
              type: 'text',
              text: `Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£: ${service}`,
              size: 'xs',
              color: '#1D4ED8',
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
              contents: [
                {
                  type: 'box',
                  layout: 'horizontal',
                  contents: [
                    { type: 'text', text: 'Ã Â¸Â£Ã Â¸Â«Ã Â¸Â±Ã Â¸ÂªÃ Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡:', size: 'xs', color: '#64748B', flex: 4 },
                    { type: 'text', text: bookingId, size: 'xs', color: '#121212', weight: 'bold', align: 'end', flex: 5 },
                  ],
                },
                {
                  type: 'box',
                  layout: 'horizontal',
                  margin: 'sm',
                  contents: [
                    { type: 'text', text: 'Ã Â¸Â§Ã Â¸Â±Ã Â¸â„¢Ã Â¸â„¢Ã Â¸Â±Ã Â¸â€Ã Â¸Â«Ã Â¸Â¡Ã Â¸Â²Ã Â¸Â¢:', size: 'xs', color: '#64748B', flex: 4 },
                    { type: 'text', text: `${date} (${timeSlot} Ã Â¸â„¢.)`, size: 'xs', color: '#0284C7', weight: 'bold', align: 'end', flex: 5 },
                  ],
                },
                {
                  type: 'box',
                  layout: 'horizontal',
                  margin: 'sm',
                  contents: [
                    { type: 'text', text: 'Ã Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²:', size: 'xs', color: '#64748B', flex: 4 },
                    { type: 'text', text: `${customerName} (${phone})`, size: 'xs', color: '#121212', align: 'end', flex: 5 },
                  ],
                },
                {
                  type: 'box',
                  layout: 'horizontal',
                  margin: 'sm',
                  contents: [
                    { type: 'text', text: 'Ã Â¸Â¢Ã Â¸Â­Ã Â¸â€Ã Â¸Å Ã Â¸Â³Ã Â¸Â£Ã Â¸Â°:', size: 'xs', color: '#64748B', flex: 4 },
                    {
                      type: 'text',
                      text: paymentMethod === 'package' ? 'Ã Â¸ÂªÃ Â¸Â´Ã Â¸â€”Ã Â¸ËœÃ Â¸Â´Ã Â¹Å’Ã Â¹ÂÃ Â¸Å¾Ã Â¹â€¡Ã Â¸â€žÃ Â¹â‚¬Ã Â¸ÂÃ Â¸Ë† (Ã Â¸Â¿0)' : `Ã Â¸Å Ã Â¸Â³Ã Â¸Â£Ã Â¸Â°Ã Â¹ÂÃ Â¸Â¥Ã Â¹â€°Ã Â¸Â§ Ã Â¸Â¿${paidAmount.toLocaleString()}`,
                      size: 'xs',
                      color: '#059669',
                      weight: 'bold',
                      align: 'end',
                      flex: 5,
                    },
                  ],
                },
                {
                  type: 'box',
                  layout: 'horizontal',
                  margin: 'sm',
                  contents: [
                    { type: 'text', text: 'Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â° LINE Ã Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²:', size: 'xs', color: '#64748B', flex: 4 },
                    {
                      type: 'text',
                      text: customerUserId ? 'Ã°Å¸Å¸Â¢ Ã Â¸ÂªÃ Â¹Ë†Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸â€šÃ Â¹â€°Ã Â¸Â² LINE Ã Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²Ã Â¹ÂÃ Â¸Â¥Ã Â¹â€°Ã Â¸Â§' : 'Ã¢Å¡Âª Ã Â¸Â¢Ã Â¸Â±Ã Â¸â€¡Ã Â¹â€žÃ Â¸Â¡Ã Â¹Ë†Ã Â¸Å“Ã Â¸Â¹Ã Â¸Â LINE (Ã Â¹ÂÃ Â¸Ë†Ã Â¹â€°Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸â€°Ã Â¸Å¾Ã Â¸Â²Ã Â¸Â°Ã Â¸Â£Ã Â¹â€°Ã Â¸Â²Ã Â¸â„¢)',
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
                label: 'Ã°Å¸â€œâ€¹ Ã Â¹â‚¬Ã Â¸â€ºÃ Â¸Â´Ã Â¸â€Ã Â¸Â£Ã Â¸Â°Ã Â¸Å¡Ã Â¸Å¡Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸Â«Ã Â¸Â²Ã Â¸Â£Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­',
                uri: 'https://autoboutique-phuket.vercel.app/',
              },
            },
          ],
        },
      },
    };

    // Build Studio Admin Stage Update Flex Message
    const adminStageFlexMessage = {
      type: 'flex',
      altText: `Ã°Å¸Å¡â€” Ã Â¸Â­Ã Â¸Â±Ã Â¸â€ºÃ Â¹â‚¬Ã Â¸â€Ã Â¸â€¢Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°Ã Â¸Â£Ã Â¸â€“: ${carDisplay} (${stageName})`,
      contents: {
        type: 'bubble',
        header: {
          type: 'box',
          layout: 'vertical',
          backgroundColor: '#121212',
          paddingAll: '16px',
          contents: [
            {
              type: 'text',
              text: 'AUTOBOUTIQUE Ã¢â‚¬Â¢ Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­Ã Â¸Â­Ã Â¸Â±Ã Â¸â€ºÃ Â¹â‚¬Ã Â¸â€Ã Â¸â€¢Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°Ã Â¸â€¡Ã Â¸Â²Ã Â¸â„¢',
              weight: 'bold',
              color: '#38BDF8',
              size: 'xs',
            },
            {
              type: 'text',
              text: `Ã°Å¸Å¡â€” Ã Â¸â€šÃ Â¸Â±Ã Â¹â€°Ã Â¸â„¢Ã Â¸â€¢Ã Â¸Â­Ã Â¸â„¢Ã Â¸â€”Ã Â¸ÂµÃ Â¹Ë† ${stageNumber}/5: ${stageName}`,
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
            },
            {
              type: 'text',
              text: `Ã Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²: ${customerName} (${phone})`,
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
                    { type: 'text', text: 'Ã Â¸Â£Ã Â¸Â«Ã Â¸Â±Ã Â¸ÂªÃ Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡:', size: 'xs', color: '#64748B', flex: 4 },
                    { type: 'text', text: bookingId, size: 'xs', color: '#121212', weight: 'bold', align: 'end', flex: 5 },
                  ],
                },
                {
                  type: 'box',
                  layout: 'horizontal',
                  margin: 'sm',
                  contents: [
                    { type: 'text', text: 'Ã Â¸â€šÃ Â¸Â±Ã Â¹â€°Ã Â¸â„¢Ã Â¸â€¢Ã Â¸Â­Ã Â¸â„¢Ã Â¸â€¡Ã Â¸Â²Ã Â¸â„¢:', size: 'xs', color: '#64748B', flex: 4 },
                    { type: 'text', text: `Ã Â¸â€šÃ Â¸Â±Ã Â¹â€°Ã Â¸â„¢Ã Â¸â€”Ã Â¸ÂµÃ Â¹Ë† ${stageNumber}/5`, size: 'xs', color: '#0284C7', weight: 'bold', align: 'end', flex: 5 },
                  ],
                },
                {
                  type: 'box',
                  layout: 'horizontal',
                  margin: 'sm',
                  contents: [
                    { type: 'text', text: 'Ã Â¸Å Ã Â¸Â·Ã Â¹Ë†Ã Â¸Â­Ã Â¸â€šÃ Â¸Â±Ã Â¹â€°Ã Â¸â„¢Ã Â¸â€¢Ã Â¸Â­Ã Â¸â„¢:', size: 'xs', color: '#64748B', flex: 4 },
                    { type: 'text', text: stageName, size: 'xs', color: '#059669', weight: 'bold', align: 'end', flex: 5 },
                  ],
                },
                {
                  type: 'box',
                  layout: 'horizontal',
                  margin: 'sm',
                  contents: [
                    { type: 'text', text: 'Ã Â¸Â§Ã Â¸Â±Ã Â¸â„¢Ã Â¸â„¢Ã Â¸Â±Ã Â¸â€Ã Â¸Â«Ã Â¸Â¡Ã Â¸Â²Ã Â¸Â¢:', size: 'xs', color: '#64748B', flex: 4 },
                    { type: 'text', text: `${date} (${timeSlot} Ã Â¸â„¢.)`, size: 'xs', color: '#121212', align: 'end', flex: 5 },
                  ],
                },
                {
                  type: 'box',
                  layout: 'horizontal',
                  margin: 'sm',
                  contents: [
                    { type: 'text', text: 'Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸ÂªÃ Â¹Ë†Ã Â¸â€¡:', size: 'xs', color: '#64748B', flex: 4 },
                    {
                      type: 'text',
                      text: customerUserId ? 'Ã°Å¸Å¸Â¢ Ã Â¸ÂªÃ Â¹Ë†Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸â€šÃ Â¹â€°Ã Â¸Â² LINE Ã Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²Ã Â¹ÂÃ Â¸Â¥Ã Â¹â€°Ã Â¸Â§' : 'Ã°Å¸â€œÂ¢ Ã Â¹ÂÃ Â¸Ë†Ã Â¹â€°Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸â€¢Ã Â¸Â·Ã Â¸Â­Ã Â¸â„¢Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­ (Ã Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²Ã Â¸Â¢Ã Â¸Â±Ã Â¸â€¡Ã Â¹â€žÃ Â¸Â¡Ã Â¹Ë†Ã Â¸Å“Ã Â¸Â¹Ã Â¸Â LINE)',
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
                label: 'Ã°Å¸â€Â Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¸ÂªÃ Â¸Â­Ã Â¸Å¡Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°Ã Â¸Â£Ã Â¸â€“Ã Â¸ÂªÃ Â¸â€',
                uri: 'https://autoboutique-phuket.vercel.app/',
              },
            },
          ],
        },
      },
    };

    let customerSent = false;
    let adminSent = false;

    // Delivery Flow
    if (channelAccessToken) {
      if (isBookingConfirmed) {
        // 1. If customer provided LINE User ID, push directly to customer!
        if (customerUserId) {
          const custText = `Ã¢Å“â€¦ [Autoboutique Phuket] Ã Â¸Â¢Ã Â¸Â·Ã Â¸â„¢Ã Â¸Â¢Ã Â¸Â±Ã Â¸â„¢Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸â€žÃ Â¸Â´Ã Â¸Â§Ã Â¸ÂªÃ Â¸Â³Ã Â¹â‚¬Ã Â¸Â£Ã Â¹â€¡Ã Â¸Ë†!\nÃ°Å¸Å¡â€” Ã Â¸Â£Ã Â¸â€“Ã Â¸Â¢Ã Â¸â„¢Ã Â¸â€¢Ã Â¹Å’: ${carInfo}\nÃ°Å¸â€˜Â¤ Ã Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²: ${customerName}\nÃ°Å¸â€œâ€¦ Ã Â¸â„¢Ã Â¸Â±Ã Â¸â€Ã Â¸Â«Ã Â¸Â¡Ã Â¸Â²Ã Â¸Â¢: ${date} (${timeSlot} Ã Â¸â„¢.)\nÃ°Å¸â€™Â° Ã Â¸Â¢Ã Â¸Â­Ã Â¸â€Ã Â¸Å Ã Â¸Â³Ã Â¸Â£Ã Â¸Â°: ${paymentMethod === 'package' ? 'Ã Â¸ÂªÃ Â¸Â´Ã Â¸â€”Ã Â¸ËœÃ Â¸Â´Ã Â¹Å’Ã Â¹ÂÃ Â¸Å¾Ã Â¹â€¡Ã Â¸â€žÃ Â¹â‚¬Ã Â¸ÂÃ Â¸Ë† (Ã Â¸Â¿0)' : `Ã Â¸Â¿${paidAmount.toLocaleString()}`}\nÃ°Å¸â€â€“ Ã Â¸Â£Ã Â¸Â«Ã Â¸Â±Ã Â¸ÂªÃ Â¸Ë†Ã Â¸Â­Ã Â¸â€¡: #${bookingId}`;
          customerSent = await sendPush(customerUserId, customerFlexMessage, custText);
        }

        // 2. Always notify studio admin of incoming bookings
        if (adminUserIds.length > 0) {
          const adminText = `Ã°Å¸â€â€ [Ã Â¹ÂÃ Â¸Ë†Ã Â¹â€°Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸â€¢Ã Â¸Â·Ã Â¸Â­Ã Â¸â„¢Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­] Ã Â¸Â¡Ã Â¸ÂµÃ Â¸â€žÃ Â¸Â´Ã Â¸Â§Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¹Æ’Ã Â¸Â«Ã Â¸Â¡Ã Â¹Ë† #${bookingId}\nÃ°Å¸Å¡â€” Ã Â¸Â£Ã Â¸â€“Ã Â¸Â¢Ã Â¸â„¢Ã Â¸â€¢Ã Â¹Å’: ${carInfo}\nÃ°Å¸â€˜Â¤ Ã Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²: ${customerName} (${phone})\nÃ°Å¸â€œâ€¦ Ã Â¸â„¢Ã Â¸Â±Ã Â¸â€Ã Â¸Â«Ã Â¸Â¡Ã Â¸Â²Ã Â¸Â¢: ${date} (${timeSlot} Ã Â¸â„¢.)\nÃ°Å¸â€™Â° Ã Â¸Å Ã Â¸Â³Ã Â¸Â£Ã Â¸Â°: ${paymentMethod === 'package' ? 'Ã Â¸ÂªÃ Â¸Â´Ã Â¸â€”Ã Â¸ËœÃ Â¸Â´Ã Â¹Å’Ã Â¹ÂÃ Â¸Å¾Ã Â¹â€¡Ã Â¸â€žÃ Â¹â‚¬Ã Â¸ÂÃ Â¸Ë† (Ã Â¸Â¿0)' : `Ã Â¸Â¿${paidAmount.toLocaleString()}`}\nÃ°Å¸â€œÂ± LINE Ã Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²: ${customerUserId ? 'Ã Â¸ÂªÃ Â¹Ë†Ã Â¸â€¡Ã Â¹ÂÃ Â¸Ë†Ã Â¹â€°Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸â€¢Ã Â¸Â·Ã Â¸Â­Ã Â¸â„¢Ã Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²Ã Â¹ÂÃ Â¸Â¥Ã Â¹â€°Ã Â¸Â§' : 'Ã Â¸Â¢Ã Â¸Â±Ã Â¸â€¡Ã Â¹â€žÃ Â¸Â¡Ã Â¹Ë†Ã Â¸Å“Ã Â¸Â¹Ã Â¸Â LINE'}`;
          const results = await Promise.all(adminUserIds.map((id) => sendPush(id, adminFlexMessage, adminText)));
          adminSent = results.some(Boolean);
        }
      } else {
        // Stage update:
        // 1. If customer has a LINE User ID, push to customer
        if (customerUserId) {
          const isDone = stageName.includes('Ã Â¹â‚¬Ã Â¸ÂªÃ Â¸Â£Ã Â¹â€¡Ã Â¸Ë†') || stageName.includes('Ã Â¸Å¾Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¡Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸Â£Ã Â¸â€“') || stageName.includes('ready') || stageNumber === 5;
          const stageText = isDone
            ? `Ã¢Å“Â¨ [Autoboutique Phuket] Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°: Ã Â¸Å¾Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¡Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸Â£Ã Â¸â€“\nÃ°Å¸Å¡â€” Ã Â¸Â£Ã Â¸â€“Ã Â¸Â¢Ã Â¸â„¢Ã Â¸â€¢Ã Â¹Å’: ${carInfo}\nÃ°Å¸â€˜Â¤ Ã Â¸â€žÃ Â¸Â¸Ã Â¸â€œ: ${customerName}\nÃ°Å¸â€â€“ Ã Â¸Â£Ã Â¸Â«Ã Â¸Â±Ã Â¸ÂªÃ Â¸Ë†Ã Â¸Â­Ã Â¸â€¡: #${bookingId}\nÃ Â¸ÂªÃ Â¸Â²Ã Â¸Â¡Ã Â¸Â²Ã Â¸Â£Ã Â¸â€“Ã Â¸â€¢Ã Â¸Â´Ã Â¸â€Ã Â¸â€¢Ã Â¹Ë†Ã Â¸Â­Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸Â£Ã Â¸â€“Ã Â¸â€”Ã Â¸ÂµÃ Â¹Ë†Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­Ã Â¹â€žÃ Â¸â€Ã Â¹â€°Ã Â¸â€”Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€”Ã Â¸ÂµÃ Â¸â€žÃ Â¸Â£Ã Â¸Â±Ã Â¸Å¡ Ã°Å¸Å¡â€”Ã°Å¸â€™Â¨`
            : `Ã°Å¸Å¡â€” [Autoboutique Phuket] Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°: Ã Â¸ÂÃ Â¸Â³Ã Â¸Â¥Ã Â¸Â±Ã Â¸â€¡Ã Â¸â€Ã Â¸Â³Ã Â¹â‚¬Ã Â¸â„¢Ã Â¸Â´Ã Â¸â„¢Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£\nÃ°Å¸Å¡â€” Ã Â¸Â£Ã Â¸â€“Ã Â¸Â¢Ã Â¸â„¢Ã Â¸â€¢Ã Â¹Å’: ${carInfo}\nÃ°Å¸â€˜Â¤ Ã Â¸â€žÃ Â¸Â¸Ã Â¸â€œ: ${customerName}\nÃ°Å¸â€â€“ Ã Â¸Â£Ã Â¸Â«Ã Â¸Â±Ã Â¸ÂªÃ Â¸Ë†Ã Â¸Â­Ã Â¸â€¡: #${bookingId}\nÃ Â¹â‚¬Ã Â¸Ë†Ã Â¹â€°Ã Â¸Â²Ã Â¸Â«Ã Â¸â„¢Ã Â¹â€°Ã Â¸Â²Ã Â¸â€”Ã Â¸ÂµÃ Â¹Ë†Ã Â¸ÂÃ Â¸Â³Ã Â¸Â¥Ã Â¸Â±Ã Â¸â€¡Ã Â¸â€”Ã Â¸Â³Ã Â¸â€žÃ Â¸Â§Ã Â¸Â²Ã Â¸Â¡Ã Â¸ÂªÃ Â¸Â°Ã Â¸Â­Ã Â¸Â²Ã Â¸â€Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸â€Ã Â¸Â¹Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â­Ã Â¸Â¢Ã Â¹Ë†Ã Â¸Â²Ã Â¸â€¡Ã Â¸â€ºÃ Â¸Â£Ã Â¸Â°Ã Â¸â€œÃ Â¸ÂµÃ Â¸â€¢Ã Â¸â€žÃ Â¸Â£Ã Â¸Â±Ã Â¸Å¡ Ã¢Å“Â¨`;
          customerSent = await sendPush(customerUserId, customerFlexMessage, stageText);
        }

        // 2. ALWAYS notify studio admin / developer of stage updates so operations & tests are immediately visible
        if (adminUserIds.length > 0) {
          const adminStageText = `Ã°Å¸Å¡â€” [Autoboutique Phuket] Ã Â¸Â­Ã Â¸Â±Ã Â¸â€ºÃ Â¹â‚¬Ã Â¸â€Ã Â¸â€¢Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°Ã Â¸Â£Ã Â¸â€“Ã Â¸ÂªÃ Â¸â€!\nÃ Â¸â€”Ã Â¸Â°Ã Â¹â‚¬Ã Â¸Å¡Ã Â¸ÂµÃ Â¸Â¢Ã Â¸â„¢/Ã Â¸Â£Ã Â¸â€“: ${carInfo} (#${bookingId})\nÃ°Å¸â€˜Â¤ Ã Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²: ${customerName} (${phone})\nÃ°Å¸â€œÂ Ã Â¸â€šÃ Â¸Â±Ã Â¹â€°Ã Â¸â„¢Ã Â¸â€¢Ã Â¸Â­Ã Â¸â„¢Ã Â¸â€”Ã Â¸ÂµÃ Â¹Ë† ${stageNumber}/5: ${stageName}\nÃ°Å¸â€œÂ± Ã Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²: ${customerUserId ? 'Ã Â¸ÂªÃ Â¹Ë†Ã Â¸â€¡Ã Â¹ÂÃ Â¸Ë†Ã Â¹â€°Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸â€¢Ã Â¸Â·Ã Â¸Â­Ã Â¸â„¢Ã Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²Ã Â¹ÂÃ Â¸Â¥Ã Â¹â€°Ã Â¸Â§' : 'Ã Â¸Â¢Ã Â¸Â±Ã Â¸â€¡Ã Â¹â€žÃ Â¸Â¡Ã Â¹Ë†Ã Â¸Å“Ã Â¸Â¹Ã Â¸Â LINE'}\nÃ°Å¸Å’Â Ã Â¹â‚¬Ã Â¸Å Ã Â¹â€¡Ã Â¸ÂÃ Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°Ã Â¸ÂªÃ Â¸â€: https://autoboutique-phuket.vercel.app/`;
          const results = await Promise.all(adminUserIds.map((id) => sendPush(id, adminStageFlexMessage, adminStageText)));
          adminSent = results.some(Boolean);
        }
      }
    }

    // LINE Notify fallback if configured
    if (lineNotifyToken) {
      try {
        const notifyMsg = isBookingConfirmed
          ? `\nÃ¢Å“â€¦ Ã Â¸Â¢Ã Â¸Â·Ã Â¸â„¢Ã Â¸Â¢Ã Â¸Â±Ã Â¸â„¢Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸â€žÃ Â¸Â´Ã Â¸Â§Ã Â¸ÂªÃ Â¸Â³Ã Â¹â‚¬Ã Â¸Â£Ã Â¹â€¡Ã Â¸Ë†!\nÃ Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²: ${customerName} (${phone})\nÃ Â¸Â£Ã Â¸â€“: ${carInfo}\nÃ Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£: ${service}\nÃ Â¸Â§Ã Â¸Â±Ã Â¸â„¢Ã Â¸â„¢Ã Â¸Â±Ã Â¸â€Ã Â¸Â«Ã Â¸Â¡Ã Â¸Â²Ã Â¸Â¢: ${date} (${timeSlot} Ã Â¸â„¢.)\nÃ Â¸Â¢Ã Â¸Â­Ã Â¸â€Ã Â¸Å Ã Â¸Â³Ã Â¸Â£Ã Â¸Â°: ${paymentMethod === 'package' ? 'Ã Â¸ÂªÃ Â¸Â´Ã Â¸â€”Ã Â¸ËœÃ Â¸Â´Ã Â¹Å’Ã Â¹ÂÃ Â¸Å¾Ã Â¹â€¡Ã Â¸â€žÃ Â¹â‚¬Ã Â¸ÂÃ Â¸Ë† (Ã Â¸Â¿0)' : `Ã Â¸Â¿${paidAmount.toLocaleString()}`}\nÃ Â¸Â£Ã Â¸Â«Ã Â¸Â±Ã Â¸ÂªÃ Â¸Ë†Ã Â¸Â­Ã Â¸â€¡: ${bookingId}`
          : `\nÃ°Å¸Å¡â€” Ã Â¸Â­Ã Â¸Â±Ã Â¸â€ºÃ Â¹â‚¬Ã Â¸â€Ã Â¸â€¢Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°Ã Â¸Â£Ã Â¸â€“Ã Â¸ÂªÃ Â¸â€!\nÃ Â¸Â£Ã Â¸â€“: ${carInfo} (#${bookingId})\nÃ Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²: ${customerName} (${phone})\nÃ Â¸â€šÃ Â¸Â±Ã Â¹â€°Ã Â¸â„¢Ã Â¸â€¢Ã Â¸Â­Ã Â¸â„¢Ã Â¸â€”Ã Â¸ÂµÃ Â¹Ë† ${stageNumber}/5: ${stageName}\nÃ Â¸Â§Ã Â¸Â±Ã Â¸â„¢Ã Â¸â„¢Ã Â¸Â±Ã Â¸â€Ã Â¸Â«Ã Â¸Â¡Ã Â¸Â²Ã Â¸Â¢: ${date} (${timeSlot} Ã Â¸â„¢.)`;
        await fetch('https://notify-api.line.me/api/notify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: `Bearer ${lineNotifyToken}`,
          },
          body: new URLSearchParams({ message: notifyMsg }),
        });
      } catch (notifyErr) {
        console.warn('LINE Notify error:', notifyErr);
      }
    }

    return NextResponse.json({
      success: true,
      deliveredToCustomer: customerSent,
      deliveredToAdmin: adminSent,
      adminRecipientsCount: adminUserIds.length,
      customerUserId: customerUserId ? `${customerUserId.slice(0, 4)}...${customerUserId.slice(-4)}` : null,
      adminUserId: adminUserId ? `${adminUserId.slice(0, 4)}...${adminUserId.slice(-4)}` : null,
      message: customerSent
        ? `Ã Â¸ÂªÃ Â¹Ë†Ã Â¸â€¡Ã Â¹ÂÃ Â¸Ë†Ã Â¹â€°Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸â€¢Ã Â¸Â·Ã Â¸Â­Ã Â¸â„¢Ã Â¸â€“Ã Â¸Â¶Ã Â¸â€¡ LINE Ã Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­Ã Â¹â‚¬Ã Â¸Â£Ã Â¸ÂµÃ Â¸Â¢Ã Â¸Å¡Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¢`
        : adminSent
        ? `Ã Â¸ÂªÃ Â¹Ë†Ã Â¸â€¡Ã Â¹ÂÃ Â¸Ë†Ã Â¹â€°Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸â€¢Ã Â¸Â·Ã Â¸Â­Ã Â¸â„¢Ã Â¹â‚¬Ã Â¸â€šÃ Â¹â€°Ã Â¸Â²Ã Â¸Å“Ã Â¸Â¹Ã Â¹â€°Ã Â¸â€Ã Â¸Â¹Ã Â¹ÂÃ Â¸Â¥Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­Ã Â¹â‚¬Ã Â¸Â£Ã Â¸ÂµÃ Â¸Â¢Ã Â¸Å¡Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¢ (Ã Â¸Â¥Ã Â¸Â¹Ã Â¸ÂÃ Â¸â€žÃ Â¹â€°Ã Â¸Â²Ã Â¸Â¢Ã Â¸Â±Ã Â¸â€¡Ã Â¹â€žÃ Â¸Â¡Ã Â¹Ë†Ã Â¹â€žÃ Â¸â€Ã Â¹â€°Ã Â¸Å“Ã Â¸Â¹Ã Â¸Â LINE)`
        : `Ã Â¸Å¡Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€”Ã Â¸Â¶Ã Â¸ÂÃ Â¸â€šÃ Â¹â€°Ã Â¸Â­Ã Â¸Â¡Ã Â¸Â¹Ã Â¸Â¥Ã Â¹â‚¬Ã Â¸Â£Ã Â¸ÂµÃ Â¸Â¢Ã Â¸Å¡Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¢`,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Error sending LINE message:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Internal Server Error',
      },
      { status: 500 }
    );
  }
}


