// Portal kayıt onayı e-postası. Saf fonksiyon: panel önizlemesi ile gönderilen e-posta aynı koddan çıkar.
// Metnin kaynağı: 04-Projects/mineaderm/content/2026-12-03-influencer-kayit-onay-maili.md (onaylı taslak).

import { PORTAL_URL, LOGO_HTML } from './announceEmail';
import { BRAND } from '../../lib/brand';

export const APPROVAL_TEMPLATE = 'portal_approved';
export const APPROVAL_SUBJECT = 'Portal hesabın açıldı, hoş geldin';
const PREHEADER = 'Artık açılan projeleri görebilir, başvurabilir ve ekiple portal üzerinden yazışabilirsin.';
const LOGIN_URL = `${PORTAL_URL}/giris`;
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const INTRO = [
  `Daha önce ${BRAND.name} ile iş birliği yapmak için bize başvurmuştun. Artık yeni iş birliği platformumuzla bu süreç çok daha kolay!`,
  'Çok yakında yeni projelerimizi platformumuzda paylaşacağız. Hesabın üzerinden ilgini çeken projelere başvurabilir ve süreci takip edebilirsin.',
];
const ROWS = [
  ['Yeni projeler', 'İş birliği projeleri yayına girdikçe portalın Projeler sayfasında görünür ve sana e-postayla da haber veririz. İlgini çeken projeye portaldan başvurabilirsin.'],
  ['Değerlendirme', 'Başvurular ve profiller proje bazında değerlendirilir. Profilin bir iş birliğine uygun görülürse seninle portal üzerinden iletişime geçeriz.'],
  ['Ara ara uğra', 'Sana özel teklifler ve ekipten gelen mesajlar portalda bekler. Zaman zaman giriş yapıp göz atmanı öneririz.'],
  ['Profilini güncel tut', 'Takipçi sayıların, içerik türlerin ve teslimat adresin güncel olursa sana uygun projelerle daha hızlı eşleşirsin.'],
];
const HOW = 'Şifre yok. Portala kayıt olduğun e-posta adresini yaz; sana gelen tek kullanımlık kodla giriş yap.';

// name: alıcının adı · unsubUrl: kişiye özel çıkış bağlantısı
export function buildApproval({ name, unsubUrl }) {
  const first = String(name || '').trim().split(/\s+/)[0];
  const hello = first ? `Merhaba ${first},` : 'Merhaba,';

  const text = [
    hello, '', ...INTRO.flatMap((p) => [p, '']),
    'Bundan sonra ne olacak?',
    ...ROWS.map(([k, v]) => `- ${k}: ${v}`), '',
    'Nasıl girersin?', HOW, '',
    `Portala giriş yap: ${LOGIN_URL}`, '',
    'Görüşmek üzere,', `${BRAND.name} ekibi`, '',
    '—',
    `Bu e-postayı ${BRAND.name} iş birliği portalına kayıt olduğun için alıyorsun.`,
    `Proje duyurularını almak istemiyorsan: ${unsubUrl}`,
  ].join('\n');

  const html = `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(APPROVAL_SUBJECT)}</title></head>
<body style="margin:0;padding:0;background:#f3f6f8;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(PREHEADER)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f6f8;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #dde5ea;border-radius:3px;font-family:'DM Sans',Arial,Helvetica,sans-serif;color:${BRAND.color};">
<tr><td style="padding:22px 28px 14px;border-bottom:2px solid ${BRAND.accent2};">
  <div style="font-size:22px;font-weight:700;letter-spacing:.5px;color:${BRAND.color};">${BRAND.name}</div>
  <div style="font-size:11px;letter-spacing:3px;text-transform:uppercase;color:${BRAND.accent2};margin-top:2px;">iş birliği</div>
</td></tr>
<tr><td style="padding:24px 28px 4px;font-size:15px;line-height:1.6;color:#22384d;">
  <p style="margin:0 0 12px;">${esc(hello)}</p>
${INTRO.map((p, i) => `  <p style="margin:0 0 ${i === INTRO.length - 1 ? 18 : 12}px;">${esc(p)}</p>`).join('\n')}
</td></tr>
<tr><td style="padding:0 28px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f8f9;border:1px solid #d5e6e9;border-radius:3px;">
  <tr><td style="padding:18px 20px 8px;font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${BRAND.accent};">Bundan sonra ne olacak?</td></tr>
  <tr><td style="padding:0 20px 14px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14.5px;line-height:1.55;color:#3c5266;">
${ROWS.map(([k, v]) => `      <tr><td style="padding:6px 0;vertical-align:top;width:22px;color:${BRAND.accent2};font-weight:700;">•</td><td style="padding:6px 0;"><b style="color:${BRAND.color};">${esc(k)}:</b> ${esc(v)}</td></tr>`).join('\n')}
    </table>
  </td></tr></table>
</td></tr>
<tr><td style="padding:22px 28px 4px;font-size:15px;line-height:1.6;color:#22384d;">
  <div style="font-size:16px;font-weight:700;color:${BRAND.color};margin-bottom:6px;">Nasıl girersin?</div>
  <p style="margin:0;">${esc(HOW)}</p>
</td></tr>
<tr><td style="padding:20px 28px 6px;">
  <a href="${LOGIN_URL}" style="display:inline-block;background:${BRAND.color};color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 22px;border-radius:3px;">Portala giriş yap</a>
</td></tr>
<tr><td style="padding:14px 28px 24px;font-size:14.5px;line-height:1.6;color:#22384d;">
  Görüşmek üzere,<br>${BRAND.name} ekibi
  <div style="margin-top:18px;">${LOGO_HTML}</div>
</td></tr>
<tr><td style="padding:16px 28px 22px;border-top:1px solid #e3eaee;font-size:12px;line-height:1.6;color:#7b8b98;">
  Bu e-postayı ${BRAND.name} iş birliği portalına kayıt olduğun için alıyorsun.
  <a href="${esc(unsubUrl)}" style="color:#5f7385;text-decoration:underline;">Proje duyurularını almak istemiyorum</a>
</td></tr>
</table>
</td></tr></table>
</body></html>`;

  return { subject: APPROVAL_SUBJECT, html, text };
}
