import { BRAND } from '../../lib/brand';
// Proje duyuru e-postası. Saf fonksiyon: panel önizlemesi ile gönderilen e-posta aynı koddan çıkar.

export const PORTAL_URL = `https://${BRAND.portalHost}`;
export const LOGO_URL = `${PORTAL_URL}${BRAND.logo}`;
export const ANNOUNCE_TEMPLATE = 'campaign_announce';
export const ANNOUNCE_TEST_TEMPLATE = 'campaign_announce_test';

const COLLAB = { barter: 'Ürün karşılığı', paid: 'Ücretli' };
const PLATFORM = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube' };

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tarih = (d) => (d ? new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' }).format(new Date(d)) : '');
const tl = (n) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(n);

export const defaultSubject = (c) => `${BRAND.abl} yeni iş birliği projesi: ${c?.title || ''}`.trim();
export const DEFAULT_INTRO = `${BRAND.loc} yeni bir iş birliği projesi yayında. Ayrıntılar aşağıda; ilgini çekerse portaldan başvurabilirsin.`;

// E-postaya eklenecek görsel: yalnız https adresi kabul edilir.
export const cleanImageUrl = (u) => {
  const v = String(u || '').trim();
  return /^https:\/\/[^\s"'<>]+$/i.test(v) && v.length <= 1000 ? v : '';
};

// Kapanıştaki marka imzası (iki şablonda ortak).
export const LOGO_HTML = `<img src="${LOGO_URL}" width="150" height="36" alt="${BRAND.name}" style="display:block;width:150px;height:auto;border:0;">`;

export const projectUrl = (id) => `${PORTAL_URL}/proje/${id}`;
export const unsubscribeUrl = (token) => `${PORTAL_URL}/abonelik?t=${encodeURIComponent(token || '')}`;

function facts(c) {
  const collab = COLLAB[c.collab_type] || '';
  return [
    ['İş birliği türü', c.collab_type === 'paid' && c.fee_amount ? `${collab} · ${tl(c.fee_amount)}` : collab],
    ['Platform', (c.platforms || []).map((p) => PLATFORM[p] || p).join(', ')],
    ['İçerik', (c.content_types || []).join(', ')],
    ['Son başvuru', tarih(c.apply_deadline)],
  ].filter(([, v]) => v);
}

// campaign: campaigns satırı · name: alıcının adı · unsubUrl: kişiye özel çıkış bağlantısı · image: isteğe bağlı görsel adresi
export function buildAnnouncement({ campaign, subject, intro, name, unsubUrl, image }) {
  const c = campaign || {};
  const subj = String(subject || '').trim() || defaultSubject(c);
  const lead = String(intro || '').trim() || DEFAULT_INTRO;
  const first = String(name || '').trim().split(/\s+/)[0];
  const hello = first ? `Merhaba ${first},` : 'Merhaba,';
  const url = projectUrl(c.id);
  const rows = facts(c);
  const img = cleanImageUrl(image);

  const text = [
    hello, '', lead, '',
    c.title, c.summary || null, '',
    ...rows.map(([k, v]) => `${k}: ${v}`), '',
    `Projeyi incele ve başvur: ${url}`,
    'Portala bu e-postayı aldığın adresle giriş yapman yeterli; şifre gerekmez, giriş kodu e-postana gelir.', '',
    `${BRAND.name}`, '',
    '—',
    `Bu e-postayı ${BRAND.name} iş birliği başvurun nedeniyle alıyorsun.`,
    `Bu e-postaları almak istemiyorsan: ${unsubUrl}`,
  ].filter((l) => l !== null).join('\n');

  const html = `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subj)}</title></head>
<body style="margin:0;padding:0;background:#f3f6f8;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(c.summary || lead)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f6f8;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #dde5ea;border-radius:3px;font-family:'DM Sans',Arial,Helvetica,sans-serif;color:${BRAND.color};">
<tr><td style="padding:22px 28px 14px;border-bottom:2px solid ${BRAND.accent2};">
  <img src="${LOGO_URL}" width="150" alt="${BRAND.name}" style="display:block;width:150px;height:auto;border:0;">
  <div style="font-size:11px;letter-spacing:3px;text-transform:uppercase;color:${BRAND.accent2};margin-top:8px;">iş birliği</div>
</td></tr>
<tr><td style="padding:24px 28px 8px;font-size:15px;line-height:1.6;color:#22384d;">
  <p style="margin:0 0 12px;">${esc(hello)}</p>
  <p style="margin:0 0 18px;">${esc(lead)}</p>
</td></tr>
${img ? `<tr><td style="padding:0 28px 16px;"><a href="${esc(url)}"><img src="${esc(img)}" width="504" alt="${esc(c.title)}" style="display:block;width:100%;max-width:504px;height:auto;border:0;border-radius:3px;"></a></td></tr>` : ''}
<tr><td style="padding:0 28px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f8f9;border:1px solid #d5e6e9;border-radius:3px;">
  <tr><td style="padding:18px 20px;">
    <div style="font-size:18px;font-weight:700;line-height:1.3;color:${BRAND.color};">${esc(c.title)}</div>
    ${c.summary ? `<div style="font-size:14.5px;line-height:1.55;color:#3c5266;margin-top:8px;">${esc(c.summary)}</div>` : ''}
    ${rows.length ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:14px;font-size:14px;line-height:1.5;">${rows.map(([k, v]) => `<tr><td style="padding:2px 14px 2px 0;color:#5f7385;white-space:nowrap;vertical-align:top;">${esc(k)}</td><td style="padding:2px 0;color:${BRAND.color};font-weight:600;">${esc(v)}</td></tr>`).join('')}</table>` : ''}
  </td></tr></table>
</td></tr>
<tr><td style="padding:22px 28px 6px;">
  <a href="${esc(url)}" style="display:inline-block;background:${BRAND.color};color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 22px;border-radius:3px;">Projeyi incele ve başvur</a>
</td></tr>
<tr><td style="padding:10px 28px 24px;font-size:13.5px;line-height:1.6;color:#5f7385;">
  Portala bu e-postayı aldığın adresle giriş yapman yeterli; şifre gerekmez, giriş kodu e-postana gelir.
  <div style="margin-top:18px;">${LOGO_HTML}</div>
</td></tr>
<tr><td style="padding:16px 28px 22px;border-top:1px solid #e3eaee;font-size:12px;line-height:1.6;color:#7b8b98;">
  Bu e-postayı ${BRAND.name} iş birliği başvurun nedeniyle alıyorsun.
  <a href="${esc(unsubUrl)}" style="color:#5f7385;text-decoration:underline;">Bu e-postaları almak istemiyorum</a>
</td></tr>
</table>
</td></tr></table>
</body></html>`;

  return { subject: subj, html, text };
}
