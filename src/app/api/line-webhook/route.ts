import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { recordLineInteraction } from '@/utils/lineBindings';
import { updateRemoteBookingStatus } from '@/utils/supabaseClient';

const CHANNEL_ACCESS_TOKEN =
  process.env.LINE_CHANNEL_ACCESS_TOKEN ||
  process.env.LINE_ACCESS_TOKEN ||
  '';

const CHANNEL_SECRET = process.env.LINE_CHANNEL_SECRET;

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'Autoboutique Phuket LINE Official Account Webhook',
    timestamp: new Date().toISOString(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();

    // 1. Webhook Signature Verification (HMAC-SHA256)
    if (CHANNEL_SECRET) {
      const signature = req.headers.get('x-line-signature');
      if (!signature) {
        return NextResponse.json({ success: false, error: 'Unauthorized: Missing LINE signature' }, { status: 401 });
      }
      const expectedSignature = crypto.createHmac('sha256', CHANNEL_SECRET).update(rawBody).digest('base64');
      const sigBuf = Buffer.from(signature);
      const expectedBuf = Buffer.from(expectedSignature);
      if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return NextResponse.json({ success: false, error: 'Unauthorized: Invalid LINE signature' }, { status: 401 });
      }
    }

    let body: any = {};
    try {
      body = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid JSON payload' }, { status: 400 });
    }
    const events = body.events || [];

    for (const event of events) {
      if (event.type === 'message' && event.message?.type === 'text') {
        const text = (event.message.text || '').trim();
        const userId = event.source?.userId;
        const replyToken = event.replyToken;

        if (!replyToken || !userId) continue;

        // Parse booking code (e.g. BK-005, #BK-005, #BK-010)
        const bookingMatch = text.match(/#?(BK-\d{3,4})/i);
        const bookingId = bookingMatch ? bookingMatch[1].toUpperCase() : null;

        // Parse phone number (e.g. 091-036-2546 or 0910362546)
        const phoneMatch = text.match(/0[689]\d{1}[-]?\d{3}[-]?\d{4}/);
        const rawPhone = phoneMatch ? phoneMatch[0].replace(/[^0-9]/g, '') : null;

        // Record interaction in the shared bindings store
        recordLineInteraction(userId, {
          bookingId: bookingId || undefined,
          phone: rawPhone || undefined,
          source: 'webhook',
        });

        let replyMessage: any;

        if (bookingId) {
          replyMessage = {
            type: 'text',
            text: `Ã°Å¸Å¡â€” [Autoboutique Phuket]\nÃ¢Å“â€¦ Ã Â¸Å“Ã Â¸Â¹Ã Â¸ÂÃ Â¸Â£Ã Â¸Â°Ã Â¸Å¡Ã Â¸Å¡Ã Â¸â€¢Ã Â¸Â´Ã Â¸â€Ã Â¸â€¢Ã Â¸Â²Ã Â¸Â¡Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°Ã Â¸Â£Ã Â¸â€“Ã Â¸ÂªÃ Â¸Â³Ã Â¹â‚¬Ã Â¸Â£Ã Â¹â€¡Ã Â¸Ë†Ã Â¸ÂªÃ Â¸Â³Ã Â¸Â«Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸â€žÃ Â¸Â´Ã Â¸Â§ #${bookingId}!\n\nÃ Â¸Â£Ã Â¸Â°Ã Â¸Å¡Ã Â¸Å¡Ã Â¸Å¡Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€”Ã Â¸Â¶Ã Â¸Â LINE ID Ã Â¸â€šÃ Â¸Â­Ã Â¸â€¡Ã Â¸â€”Ã Â¹Ë†Ã Â¸Â²Ã Â¸â„¢ (${userId.slice(0, 6)}...) Ã Â¹â‚¬Ã Â¸Â£Ã Â¸ÂµÃ Â¸Â¢Ã Â¸Å¡Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¢Ã Â¹ÂÃ Â¸Â¥Ã Â¹â€°Ã Â¸Â§\nÃ Â¹â‚¬Ã Â¸Â¡Ã Â¸Â·Ã Â¹Ë†Ã Â¸Â­Ã Â¹â‚¬Ã Â¸Ë†Ã Â¹â€°Ã Â¸Â²Ã Â¸Â«Ã Â¸â„¢Ã Â¹â€°Ã Â¸Â²Ã Â¸â€”Ã Â¸ÂµÃ Â¹Ë†Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­Ã Â¸Â­Ã Â¸Â±Ã Â¸â€ºÃ Â¹â‚¬Ã Â¸â€Ã Â¸â€¢Ã Â¸â€šÃ Â¸Â±Ã Â¹â€°Ã Â¸â„¢Ã Â¸â€¢Ã Â¸Â­Ã Â¸â„¢Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸Â¥Ã Â¹â€°Ã Â¸Â²Ã Â¸â€¡Ã Â¸Â£Ã Â¸â€“ Ã Â¸Â£Ã Â¸Â°Ã Â¸Å¡Ã Â¸Å¡Ã Â¸Ë†Ã Â¸Â°Ã Â¸ÂªÃ Â¹Ë†Ã Â¸â€¡Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¹ÂÃ Â¸Ë†Ã Â¹â€°Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸â€¢Ã Â¸Â·Ã Â¸Â­Ã Â¸â„¢Ã Â¸ÂªÃ Â¸â€Ã Â¸â€¢Ã Â¸Â£Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸â€šÃ Â¹â€°Ã Â¸Â²Ã Â¸Â«Ã Â¹â€°Ã Â¸Â­Ã Â¸â€¡Ã Â¹ÂÃ Â¸Å Ã Â¸â€”Ã Â¸â„¢Ã Â¸ÂµÃ Â¹â€°Ã Â¸â€”Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€”Ã Â¸ÂµÃ Â¸â€žÃ Â¸Â£Ã Â¸Â±Ã Â¸Å¡ Ã¢Å“Â¨\n\nÃ°Å¸Å’Â Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¸ÂªÃ Â¸Â­Ã Â¸Å¡Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°Ã Â¸Â£Ã Â¸â€“Ã Â¸ÂªÃ Â¸â€: https://autoboutique-phuket.vercel.app/`,
          };

          // Try updating remote status if configured
          try {
            updateRemoteBookingStatus(bookingId, 'active_linked');
          } catch (e) {}
        } else if (rawPhone) {
          replyMessage = {
            type: 'text',
            text: `Ã°Å¸Å¡â€” [Autoboutique Phuket]\nÃ¢Å“â€¦ Ã Â¹â‚¬Ã Â¸Å Ã Â¸Â·Ã Â¹Ë†Ã Â¸Â­Ã Â¸Â¡Ã Â¸â€¢Ã Â¹Ë†Ã Â¸Â­Ã Â¹â‚¬Ã Â¸Å¡Ã Â¸Â­Ã Â¸Â£Ã Â¹Å’Ã Â¹â€šÃ Â¸â€”Ã Â¸Â£ ${rawPhone.slice(0, 3)}-${rawPhone.slice(3, 6)}-${rawPhone.slice(6)} Ã Â¹â‚¬Ã Â¸â€šÃ Â¹â€°Ã Â¸Â²Ã Â¸ÂÃ Â¸Â±Ã Â¸Å¡ LINE Ã Â¸ÂªÃ Â¸Â³Ã Â¹â‚¬Ã Â¸Â£Ã Â¹â€¡Ã Â¸Ë†!\n\nÃ Â¸Â£Ã Â¸Â°Ã Â¸Å¡Ã Â¸Å¡Ã Â¸Ë†Ã Â¸Â°Ã Â¸ÂªÃ Â¹Ë†Ã Â¸â€¡Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¹ÂÃ Â¸Ë†Ã Â¹â€°Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸â€¢Ã Â¸Â·Ã Â¸Â­Ã Â¸â„¢Ã Â¸â€”Ã Â¸Â¸Ã Â¸ÂÃ Â¸â€žÃ Â¸Â´Ã Â¸Â§Ã Â¸â€¡Ã Â¸Â²Ã Â¸â„¢Ã Â¸â€”Ã Â¸ÂµÃ Â¹Ë†Ã Â¸â€¢Ã Â¸Â£Ã Â¸â€¡Ã Â¸ÂÃ Â¸Â±Ã Â¸Å¡Ã Â¹â‚¬Ã Â¸Å¡Ã Â¸Â­Ã Â¸Â£Ã Â¹Å’Ã Â¸â„¢Ã Â¸ÂµÃ Â¹â€°Ã Â¹â‚¬Ã Â¸â€šÃ Â¹â€°Ã Â¸Â²Ã Â¹ÂÃ Â¸Å Ã Â¸â€”Ã Â¸â„¢Ã Â¸ÂµÃ Â¹â€°Ã Â¸Â­Ã Â¸Â±Ã Â¸â€¢Ã Â¹â€šÃ Â¸â„¢Ã Â¸Â¡Ã Â¸Â±Ã Â¸â€¢Ã Â¸Â´Ã Â¸â€žÃ Â¸Â£Ã Â¸Â±Ã Â¸Å¡ Ã¢Å“Â¨\n\nÃ°Å¸Å’Â Ã Â¹â‚¬Ã Â¸Â§Ã Â¹â€¡Ã Â¸Å¡Ã Â¹â€žÃ Â¸â€¹Ã Â¸â€¢Ã Â¹Å’Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­: https://autoboutique-phuket.vercel.app/`,
          };
        } else {
          // General welcome / instructions
          replyMessage = {
            type: 'text',
            text: `Ã¢Å“Â¨ Ã Â¸Â¢Ã Â¸Â´Ã Â¸â„¢Ã Â¸â€Ã Â¸ÂµÃ Â¸â€¢Ã Â¹â€°Ã Â¸Â­Ã Â¸â„¢Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸ÂªÃ Â¸Â¹Ã Â¹Ë† Autoboutique Phuket Ã¢Å“Â¨\nÃ Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­Ã Â¸Â¥Ã Â¹â€°Ã Â¸Â²Ã Â¸â€¡Ã Â¸Â£Ã Â¸â€“Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸â€Ã Â¸ÂµÃ Â¹â‚¬Ã Â¸â€”Ã Â¸Â¥Ã Â¸Â¥Ã Â¸Â´Ã Â¹Ë†Ã Â¸â€¡Ã Â¸Â£Ã Â¸Â°Ã Â¸â€Ã Â¸Â±Ã Â¸Å¡Ã Â¸Å¾Ã Â¸Â£Ã Â¸ÂµÃ Â¹â‚¬Ã Â¸Â¡Ã Â¸ÂµÃ Â¸Â¢Ã Â¸Â¡\n\nÃ°Å¸â€œÅ’ Ã Â¸Â§Ã Â¸Â´Ã Â¸ËœÃ Â¸ÂµÃ Â¹â‚¬Ã Â¸â€ºÃ Â¸Â´Ã Â¸â€Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¹ÂÃ Â¸Ë†Ã Â¹â€°Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸â€¢Ã Â¸Â·Ã Â¸Â­Ã Â¸â„¢Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°Ã Â¸â€¡Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â¥Ã Â¹â€°Ã Â¸Â²Ã Â¸â€¡Ã Â¸Â£Ã Â¸â€“:\nÃ¢â‚¬Â¢ Ã Â¸Å¾Ã Â¸Â´Ã Â¸Â¡Ã Â¸Å¾Ã Â¹Å’Ã Â¸Â£Ã Â¸Â«Ã Â¸Â±Ã Â¸ÂªÃ Â¸â€žÃ Â¸Â´Ã Â¸Â§ Ã Â¹â‚¬Ã Â¸Å Ã Â¹Ë†Ã Â¸â„¢ #BK-010 Ã Â¸Â«Ã Â¸Â£Ã Â¸Â·Ã Â¸Â­ #BK-001\nÃ¢â‚¬Â¢ Ã Â¸Â«Ã Â¸Â£Ã Â¸Â·Ã Â¸Â­Ã Â¸Å¾Ã Â¸Â´Ã Â¸Â¡Ã Â¸Å¾Ã Â¹Å’Ã Â¹â‚¬Ã Â¸Å¡Ã Â¸Â­Ã Â¸Â£Ã Â¹Å’Ã Â¹â€šÃ Â¸â€”Ã Â¸Â£Ã Â¸Â¨Ã Â¸Â±Ã Â¸Å¾Ã Â¸â€”Ã Â¹Å’Ã Â¸â€”Ã Â¸ÂµÃ Â¹Ë†Ã Â¹Æ’Ã Â¸Å Ã Â¹â€°Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸â€žÃ Â¸Â´Ã Â¸Â§\n\nÃ Â¸Â£Ã Â¸Â°Ã Â¸Å¡Ã Â¸Å¡Ã Â¸Ë†Ã Â¸Â°Ã Â¸Å“Ã Â¸Â¹Ã Â¸ÂÃ Â¸Å¡Ã Â¸Â±Ã Â¸ÂÃ Â¸Å Ã Â¸Âµ LINE Ã Â¸â„¢Ã Â¸ÂµÃ Â¹â€°Ã Â¹â‚¬Ã Â¸â€šÃ Â¹â€°Ã Â¸Â²Ã Â¸ÂÃ Â¸Â±Ã Â¸Å¡Ã Â¸â€žÃ Â¸Â´Ã Â¸Â§Ã Â¸â€¡Ã Â¸Â²Ã Â¸â„¢Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¹ÂÃ Â¸Ë†Ã Â¹â€°Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸â€¢Ã Â¸Â·Ã Â¸Â­Ã Â¸â„¢Ã Â¸ÂªÃ Â¸â€Ã Â¸â€”Ã Â¸Â¸Ã Â¸ÂÃ Â¸â€šÃ Â¸Â±Ã Â¹â€°Ã Â¸â„¢Ã Â¸â€¢Ã Â¸Â­Ã Â¸â„¢Ã Â¸â€”Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€”Ã Â¸ÂµÃ Â¸â€žÃ Â¸Â£Ã Â¸Â±Ã Â¸Å¡ Ã°Å¸Å¡â€”Ã°Å¸â€™Â¨\n\nÃ°Å¸Å’Â Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸â€žÃ Â¸Â´Ã Â¸Â§/Ã Â¹â‚¬Ã Â¸Å Ã Â¹â€¡Ã Â¸ÂÃ Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°: https://autoboutique-phuket.vercel.app/\nÃ°Å¸â€œÅ¾ Ã Â¹â€šÃ Â¸â€”Ã Â¸Â£Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­: 066 109 8306`,
          };
        }

        // Send reply via LINE Messaging API reply endpoint (skip dummy verification tokens)
        const isTestToken = replyToken.startsWith('00000000') || replyToken.startsWith('ffffffff');
        if (!isTestToken && CHANNEL_ACCESS_TOKEN) {
          try {
            await fetch('https://api.line.me/v2/bot/message/reply', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}`,
              },
              body: JSON.stringify({
                replyToken,
                messages: [replyMessage],
              }),
            });
          } catch (replyErr) {
            console.warn('LINE reply error:', replyErr);
          }
        }
      }
    }

    return NextResponse.json({ success: true, count: events.length });
  } catch (err: any) {
    console.error('LINE Webhook Error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}


