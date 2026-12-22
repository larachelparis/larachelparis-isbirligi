import { BRAND } from './brand';
// Resend HTTP API ile tekil e-posta gönderimi (yalnız sunucu tarafı).
// Anahtar: RESEND_API_KEY ortam değişkeni (Vercel > project-3t4cf > Environment Variables).
// Alan adı mineaderm.com Resend'de doğrulanmış; gönderen isbirligi@mineaderm.com.

export const RESEND_FROM = process.env.RESEND_FROM || BRAND.mailFrom;
export const RESEND_REPLY_TO = process.env.RESEND_REPLY_TO || BRAND.email;

export const resendConfigured = () => Boolean(process.env.RESEND_API_KEY);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const MESSAGES = {
  401: 'Resend anahtarı geçersiz (RESEND_API_KEY)',
  403: 'Resend bu gönderime izin vermedi (anahtar yetkisi ya da alan adı)',
};

// Dönen: { ok, id?, error?, status?, fatal? } — fatal: devam etmenin anlamı yok (anahtar / kota).
export async function sendEmail({ to, subject, html, text, headers, idempotencyKey }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, fatal: true, error: 'RESEND_API_KEY tanımlı değil' };

  const body = JSON.stringify({ from: RESEND_FROM, to: [to], reply_to: RESEND_REPLY_TO, subject, html, text, headers });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    let res;
    try {
      res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
        },
        body,
        cache: 'no-store',
      });
    } catch (e) {
      return { ok: false, error: `Resend'e ulaşılamadı: ${e.message}` };
    }
    const j = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, id: j.id || null };

    const detail = j.message || j.error?.message || j.name || `HTTP ${res.status}`;
    const quota = /quota/i.test(`${j.name || ''} ${detail}`);
    // Saniyelik hız sınırı: kısa bekleyip yeniden dene. Günlük/aylık kota ise bekleme çözmez.
    if (res.status === 429 && !quota && attempt < 2) { await sleep(1200 * (attempt + 1)); continue; }
    return {
      ok: false,
      status: res.status,
      fatal: [401, 403].includes(res.status) || res.status === 429,
      error: quota ? `Resend gönderim kotası doldu: ${detail}` : (MESSAGES[res.status] ? `${MESSAGES[res.status]}: ${detail}` : detail),
    };
  }
  return { ok: false, fatal: true, error: 'Resend hız sınırı aşılamadı' };
}
