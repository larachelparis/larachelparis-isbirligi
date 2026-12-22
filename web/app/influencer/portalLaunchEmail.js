// "İş birliği portalı açıldı" duyuru e-postası. Saf fonksiyon: panel önizlemesi ile gönderilen e-posta aynı koddan çıkar.
// Metnin kaynağı: 04-Projects/mineaderm/content/2026-12-03-influencer-portal-duyuru-maili.md (onaylı taslak).

import { PORTAL_URL, LOGO_HTML } from './announceEmail';
import { BRAND } from '../../lib/brand';

export const PORTAL_LAUNCH_TEMPLATE = 'portal_launch';
export const PORTAL_LAUNCH_TEST_TEMPLATE = 'portal_launch_test';
export const LAUNCH_DEFAULT_SUBJECT = `${BRAND.name} iş birliği portalı açıldı`;
export const LAUNCH_PREHEADER = 'Projelere başvur, kargonu ve içeriğini tek yerden takip et. Şifre yok, giriş kodu e-postana gelir.';

const LOGIN_URL = `${PORTAL_URL}/giris`;
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// openCount: portalda yayında olan proje sayısı. 0 ise "Açık projeler" maddesi "yakında" diline geçer.
function features(openCount) {
  const projects = openCount > 0
    ? ['Açık projeler', 'Yayındaki iş birliklerini ürün, platform ve son başvuru tarihiyle gör. Sana uyana birkaç tıkla başvur.']
    : ['Yeni projeler', 'Yeni iş birlikleri yayına girdiğinde ilk burada görünecek: ürün, platform ve son başvuru tarihiyle. Sana uyana birkaç tıkla başvurursun.'];
  return [
    projects,
    ['Başvuru takibi', 'Başvurun hangi aşamada? Onay, kargo, çekim, yayın… Her adımı görürsün, kargo takip numaran da orada.'],
    ['Ekiple doğrudan yazışma', 'Sorunu başvurunun içinden yaz, yanıtımızı aynı yerde gör.'],
    ['Sana özel teklifler', 'Profilin bir projeye uyuyorsa seni doğrudan davet ederiz. Kabul etmek ya da geçmek senin elinde.'],
    ['Kolay içerik teslimi', 'Paylaşım linkini portaldan gönder, geri bildirimi orada al. Ücretli işlerde faturanı da buradan yükleyebilirsin.'],
    ['Seviyen', "Tamamladığın her iş birliği seni 1. Seviye'den 4. Seviye'ye doğru taşır. Zamanında ve revizyonsuz teslimler skorunu yükseltir."],
  ];
}

const INTRO = `Daha önce ${BRAND.name} ile iş birliği yapmak için bize başvurmuştun. Bu süreci senin için daha kolay hale getirmek istedik ve içerik üreticilerimize özel bir portal açtık:`;
const PAIN = 'DM\'lerde kaybolan mesajlar, "kargom nerede?" soruları, ayrı ayrı gönderilen linkler… Artık hepsi tek bir yerde.';
const HOW = 'Şifre yok. Portala bu e-postayı aldığın adresi yaz; sana gelen tek kullanımlık kodla giriş yap. Başvuru formunda verdiğin bilgiler profilinde hazır bekliyor. Eksik bir şey varsa birkaç dakikada tamamlayabilirsin. Profilin ne kadar eksiksizse sana uygun projelerle o kadar hızlı eşleşirsin.';

// name: alıcının adı · unsubUrl: kişiye özel çıkış bağlantısı · openCount: yayındaki proje sayısı
export function buildPortalLaunch({ subject, name, unsubUrl, openCount = 0 }) {
  const subj = String(subject || '').trim() || LAUNCH_DEFAULT_SUBJECT;
  const first = String(name || '').trim().split(/\s+/)[0];
  const hello = first ? `Merhaba ${first},` : 'Merhaba,';
  const rows = features(openCount);

  const text = [
    hello, '',
    `${INTRO} ${PORTAL_URL.replace('https://', '')}`, '',
    PAIN, '',
    'Portalda neler var?',
    ...rows.map(([k, v]) => `- ${k}: ${v}`), '',
    'Nasıl girersin?',
    HOW, '',
    `Portala giriş yap: ${LOGIN_URL}`, '',
    'Görüşmek üzere,', `${BRAND.name} ekibi`, '',
    '—',
    `Bu e-postayı ${BRAND.name} iş birliği başvurun nedeniyle alıyorsun.`,
    `Bu e-postaları almak istemiyorsan: ${unsubUrl}`,
  ].join('\n');

  const html = `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subj)}</title></head>
<body style="margin:0;padding:0;background:#f3f6f8;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(LAUNCH_PREHEADER)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f6f8;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #dde5ea;border-radius:3px;font-family:'DM Sans',Arial,Helvetica,sans-serif;color:${BRAND.color};">
<tr><td style="padding:22px 28px 14px;border-bottom:2px solid ${BRAND.accent2};">
  <div style="font-size:22px;font-weight:700;letter-spacing:.5px;color:${BRAND.color};">${BRAND.name}</div>
  <div style="font-size:11px;letter-spacing:3px;text-transform:uppercase;color:${BRAND.accent2};margin-top:2px;">iş birliği</div>
</td></tr>
<tr><td style="padding:24px 28px 4px;font-size:15px;line-height:1.6;color:#22384d;">
  <p style="margin:0 0 12px;">${esc(hello)}</p>
  <p style="margin:0 0 12px;">${esc(INTRO)} <a href="${PORTAL_URL}" style="color:${BRAND.accent};font-weight:600;">${BRAND.portalHost}</a></p>
  <p style="margin:0 0 18px;">${esc(PAIN)}</p>
</td></tr>
<tr><td style="padding:0 28px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f8f9;border:1px solid #d5e6e9;border-radius:3px;">
  <tr><td style="padding:18px 20px 8px;font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${BRAND.accent};">Portalda neler var?</td></tr>
  <tr><td style="padding:0 20px 14px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14.5px;line-height:1.55;color:#3c5266;">
${rows.map(([k, v]) => `      <tr><td style="padding:6px 0;vertical-align:top;width:22px;color:${BRAND.accent2};font-weight:700;">•</td><td style="padding:6px 0;"><b style="color:${BRAND.color};">${esc(k)}:</b> ${esc(v)}</td></tr>`).join('\n')}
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
  Bu e-postayı ${BRAND.name} iş birliği başvurun nedeniyle alıyorsun.
  <a href="${esc(unsubUrl)}" style="color:#5f7385;text-decoration:underline;">Bu e-postaları almak istemiyorum</a>
</td></tr>
</table>
</td></tr></table>
</body></html>`;

  return { subject: subj, html, text };
}
