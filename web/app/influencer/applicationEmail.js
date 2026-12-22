// Başvuru işlem e-postaları: "Başvurun onaylandı" ve "Ürünlerin kargoya verildi".
// Saf fonksiyonlar: karttaki önizleme ile gönderilen e-posta aynı koddan çıkar.
// Bunlar başvuru sonucudur, duyuru değildir; bu yüzden "almak istemiyorum" bağlantısı taşımazlar.

import { PORTAL_URL, LOGO_HTML, LOGO_URL } from './announceEmail';
import { BRAND } from '../../lib/brand';

export const APPLICATIONS_URL = `${PORTAL_URL}/basvurularim`;

// Ücretli projelerde portalda proje sayfasının en üstünde ve başvuru e-postalarının altında aynı metin.
// Portaldaki kopyası: portal/lib/portal.js PAID_NOTICE.
export const PAID_NOTICE = 'İşletmeler veya istisna belgesi olan kişiler bu seçeneği seçebilir, sizden ödeme için fatura talep edilecektir.';

const AFTER_SHIP = ['shipped', 'delivered', 'content_submitted', 'revision', 'content_approved', 'published', 'completed'];

// kind -> şablon adı (portal_email_log.template), hangi durumlarda gönderilebilir, kart etiketleri
export const APP_EMAILS = {
  approved: {
    template: 'application_approved', statuses: ['approved', ...AFTER_SHIP],
    label: 'Onay e-postası', notReady: 'Başvuru onaylı değil; önce “Onayla”',
  },
  shipped: {
    template: 'application_shipped', statuses: AFTER_SHIP,
    label: 'Kargo e-postası', notReady: 'Başvuru “Ürün gönderildi” adımında değil',
  },
  // Revizyon birden çok kez istenebilir: tekrar engeli yok (once: false), not zorunlu.
  revision: {
    template: 'application_revision', statuses: ['revision', 'content_submitted'], once: false, needsNote: true,
    label: 'Revizyon e-postası', notReady: 'Başvuru “İçerik geldi” ya da “Revizyon istendi” adımında değil',
  },
  // Mesaj bildirimi: panelden yazılan mesajın kopyası, kutucuk işaretliyse ve onaylanınca gider.
  message: {
    template: 'application_message', once: false, needsNote: true,
    statuses: ['applied', 'approved', 'waitlist', 'rejected', ...AFTER_SHIP],
    label: 'Mesaj e-postası', notReady: 'Geri çekilmiş başvuruya e-posta gönderilmez',
  },
};
export const APP_EMAIL_TEMPLATES = Object.values(APP_EMAILS).map((k) => k.template);

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const productTitles = (campaign) => (Array.isArray(campaign?.products) ? campaign.products : [])
  .map((p) => String(p?.title || '').trim()).filter(Boolean);

// Ortak gövde. blocks: [{ title, lines: [metin] }] kutuları; paragraphs: düz paragraflar.
function layout({ subject, hello, headline, lead, blocks, paragraphs, paid = false }) {
  const text = [
    hello, '', headline, lead, '',
    ...blocks.flatMap((b) => [`${b.title}:`, ...b.lines.map((l) => `• ${l}`), '']),
    ...paragraphs.flatMap((p) => [p, '']),
    `Başvurularım: ${APPLICATIONS_URL}`, '',
    `${BRAND.name}`, '',
    ...(paid ? [`Ücretli iş birliği: ${PAID_NOTICE}`, ''] : []),
    '—',
    `Bu e-posta, ${BRAND.name} iş birliği portalındaki başvurunla ilgili bilgilendirme amacıyla gönderildi.`,
  ].join('\n');

  const html = `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f3f6f8;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(`${headline} ${lead}`)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f6f8;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #dde5ea;border-radius:3px;font-family:'DM Sans',Arial,Helvetica,sans-serif;color:${BRAND.color};">
<tr><td style="padding:22px 28px 14px;border-bottom:2px solid ${BRAND.accent2};">
  <img src="${LOGO_URL}" width="150" alt="${BRAND.name}" style="display:block;width:150px;height:auto;border:0;">
  <div style="font-size:11px;letter-spacing:3px;text-transform:uppercase;color:${BRAND.accent2};margin-top:8px;">iş birliği</div>
</td></tr>
<tr><td style="padding:24px 28px 4px;font-size:15px;line-height:1.6;color:#22384d;">
  <p style="margin:0 0 12px;">${esc(hello)}</p>
  <p style="margin:0 0 6px;font-size:17px;font-weight:700;color:${BRAND.color};">${esc(headline)}</p>
  <p style="margin:0 0 16px;">${esc(lead)}</p>
</td></tr>
${blocks.map((b) => `<tr><td style="padding:0 28px 10px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f8f9;border:1px solid #d5e6e9;border-radius:3px;">
  <tr><td style="padding:14px 20px;font-size:14.5px;line-height:1.6;color:${BRAND.color};">
    <div style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#5f7385;margin-bottom:6px;">${esc(b.title)}</div>
    ${b.lines.map((l) => `<div style="font-weight:600;">${esc(l)}</div>`).join('')}
  </td></tr></table>
</td></tr>`).join('\n')}
${paragraphs.map((p) => `<tr><td style="padding:6px 28px 0;font-size:14.5px;line-height:1.6;color:#3c5266;">${esc(p)}</td></tr>`).join('\n')}
<tr><td style="padding:20px 28px 6px;">
  <a href="${esc(APPLICATIONS_URL)}" style="display:inline-block;background:${BRAND.color};color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 22px;border-radius:3px;">Başvurularımı gör</a>
</td></tr>
<tr><td style="padding:18px 28px 24px;">${LOGO_HTML}</td></tr>
${paid ? `<tr><td style="padding:0 28px 22px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff8e6;border:1px solid #f1d79a;border-radius:3px;">
  <tr><td style="padding:12px 16px;font-size:13.5px;line-height:1.55;color:#5c4400;">
    <div style="font-size:11.5px;letter-spacing:1.2px;text-transform:uppercase;color:#8a6a12;margin-bottom:4px;font-weight:700;">Ücretli iş birliği</div>
    ${esc(PAID_NOTICE)}
  </td></tr></table>
</td></tr>` : ''}
<tr><td style="padding:16px 28px 22px;border-top:1px solid #e3eaee;font-size:12px;line-height:1.6;color:#7b8b98;">
  Bu e-posta, ${BRAND.name} iş birliği portalındaki başvurunla ilgili bilgilendirme amacıyla gönderildi.
</td></tr>
</table>
</td></tr></table>
</body></html>`;

  return { subject, html, text };
}

// kind: 'approved' | 'shipped' · campaign: { title, products } · name: alıcının adı
// note: isteğe bağlı ek cümle · cargo: { company, tracking } (yalnız 'shipped')
export function buildApplicationEmail({ kind, campaign, name, note, cargo }) {
  const c = campaign || {};
  const first = String(name || '').trim().split(/\s+/)[0];
  const hello = first ? `Merhaba ${first},` : 'Merhaba,';
  const products = productTitles(c);
  const extra = String(note || '').trim();
  const L = (o) => layout({ ...o, paid: c.collab_type === 'paid' });
  const productBlock = (title) => (products.length ? [{ title, lines: products }] : []);

  if (kind === 'revision') {
    const items = extra.split(/\n+/).map((l) => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);
    return L({
      subject: `İçeriğin için küçük bir düzenleme: ${c.title || ''}`.trim(),
      hello,
      headline: `“${c.title}” projesi için gönderdiğin içerik için teşekkürler.`,
      lead: 'Yayından önce birkaç küçük düzenleme rica ediyoruz.',
      blocks: items.length ? [{ title: 'İstenen düzenlemeler', lines: items }] : [],
      paragraphs: ['Düzenlenmiş içeriği hazır olunca bu e-postayı yanıtlayarak bize iletebilirsin. Sorun olursa yine bu e-postayı yanıtlaman yeterli.'],
    });
  }

  if (kind === 'message') {
    const lines = extra.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    return L({
      subject: `Yeni mesajın var: ${c.title || ''}`.trim(),
      hello,
      headline: `“${c.title}” projesine yaptığın başvuruyla ilgili sana bir mesaj yazdık.`,
      lead: 'Mesajı aşağıda bulabilirsin.',
      blocks: lines.length ? [{ title: 'Mesaj', lines }] : [],
      paragraphs: ['Yanıtlamak için portalda Başvurularım sayfasındaki ilgili başvurunun altından mesajlaşmayı açabilirsin.'],
    });
  }

  if (kind === 'shipped') {
    const company = String(cargo?.company || '').trim();
    const tracking = String(cargo?.tracking || '').trim();
    const cargoLines = [company && `Kargo firması: ${company}`, tracking && `Takip numarası: ${tracking}`].filter(Boolean);
    return L({
      subject: `Ürünlerin kargoya verildi: ${c.title || ''}`.trim(),
      hello,
      headline: `“${c.title}” projesi için ürünlerin kargoya verildi.`,
      lead: cargoLines.length ? 'Kargo bilgilerin aşağıda.' : 'Kısa süre içinde adresine ulaşacak.',
      blocks: [...(cargoLines.length ? [{ title: 'Kargo', lines: cargoLines }] : []), ...productBlock('Gönderilen ürünler')],
      paragraphs: [
        ...(extra ? [extra] : []),
        'Ürünler eline ulaştıktan sonra içerik beklentilerini ve teslim süresini portaldaki proje sayfasından görebilirsin.',
      ],
    });
  }

  return L({
    subject: `Başvurun onaylandı: ${c.title || ''}`.trim(),
    hello,
    headline: `“${c.title}” projesi için yaptığın başvuru onaylandı.`,
    lead: products.length ? 'Aşağıdaki ürünlerini en kısa zamanda kargoya vereceğiz.' : 'Ürünlerini en kısa zamanda kargoya vereceğiz.',
    blocks: productBlock('Gönderilecek ürünler'),
    paragraphs: [
      ...(extra ? [extra] : []),
      'Başvurunun durumunu, proje ayrıntılarını ve içerik beklentilerini portaldan takip edebilirsin. Kargo adresin değiştiyse portaldaki profilinden güncellemen yeterli.',
    ],
  });
}
