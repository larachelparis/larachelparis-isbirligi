import { denyUnlessOwner } from '../../../lib/supabase/guard';

export const maxDuration = 30;
export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const deny = await denyUnlessOwner(); if (deny) return deny;
    const { reviewId, content } = await req.json();
    if (!reviewId || !content?.trim()) return Response.json({ error: 'Eksik bilgi' }, { status: 400 });
    const PRIV = process.env.JUDGEME_PRIVATE_TOKEN, SHOP = process.env.JUDGEME_SHOP;
    const url = `https://api.judge.me/api/v1/replies?api_token=${PRIV}&shop_domain=${SHOP}`;
    const res = await fetch(url, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ review_id: Number(reviewId), send_reply_email: true, reply: { content: content.trim() } }),
    });
    const txt = await res.text();
    let d; try { d = JSON.parse(txt); } catch { d = { raw: txt }; }
    if (!res.ok || d.error) return Response.json({ error: d.error || `Judge.me hata (${res.status})` }, { status: 500 });
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
