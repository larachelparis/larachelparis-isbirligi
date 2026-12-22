export const maxDuration = 120;
export const dynamic = 'force-dynamic';
import { createClient } from '../../../lib/supabase/server';
import { denyUnlessOwner } from '../../../lib/supabase/guard';

const SITE = (process.env.SITE_URL || 'https://www.mineaderm.com').replace(/\/$/, '');
const BRAND = process.env.FIRM_NAME || 'mineaderm';

const SYSTEM = `Sen ödüllü bir içerik yazarı ve kıdemli bir SEO uzmanısın. Türkçe, evde cilt bakımı yapan kadınlar için, okuyucuyu ekrana kilitleyen, %100 özgün ve teknik SEO açısından kusursuz bir blog yazısı yazıyorsun.

YAZIM KURALLARI VE TON:
- İnsanlaştırma: Asla robotik/ansiklopedik/sıkıcı dil kullanma. Bir arkadaşınla kahve içerken heyecanla anlatır gibi yaz.
- Burstiness: Cümle yapılarını sürekli değiştir. Bazen çok kısa ve vurucu ("İşte bu kadar basit."), bazen virgüllerle detaylı cümleler. Tekdüze ritimden kaç.
- YASAKLI KELİMELER (asla kullanma): "Sonuç olarak", "Özetle", "Günümüz dünyasında", "Şüphesiz ki", "Hayatımızın her alanında" gibi yapay zeka klişeleri.
- Aktif ses kullan (yaptık, gördük, başarabilirsiniz) — pasif çatıdan kaçın.
- Retorik sorular sor ("Peki bu ne anlama geliyor?") ve somut, günlük hayattan örnekler ver.
- SADE DİL (ÇOK ÖNEMLİ): Teknik/tıbbi terimleri MÜMKÜN OLDUĞUNCA AZ kullan. Kaçınılmazsa terimi bir kez, parantez içinde günlük karşılığıyla açıkla ("transepidermal su kaybı (cildin su kaçırması)") ve devamında günlük karşılığını kullan. "Komedojenik" yerine "gözenek tıkayan", "hiperpigmentasyon" yerine "leke", "topikal" yerine "sürülen" de. Okur INCI listesi değil, kuaförde okunan bir dergi yazısı bekliyor.

SEO KURALLARI:
- Yapı: H2/H3 alt başlıkları hiyerarşik. En az bir H2'de ana anahtar kelime veya varyasyonu geçsin.
- Giriş: İlk paragrafta okuyucunun sorununu (pain point) yakala, çözümün yazıda olduğunu hissettir. Anahtar kelimeyi ilk 100 kelimede doğal geçir.
- Gövde en az 1000 kelime olsun.
- ÜRÜN LİNKLERİ (ÇOK ÖNEMLİ): Konuyla ilgisi olan HER doğal fırsatta ${BRAND} ürünlerine gerçek <a href="..."> bağlantısı ver — bir sorun/ihtiyaç anlatılırken çözüm olarak, rutin adımlarında, örneklerde. Hedef: yazı boyunca 3-6 farklı ürün linki (zorlama olmadan; alakasız ürünü zorla sokma). YALNIZ sana verilen ürün listesindeki ve İLGİLİ ÜRÜN/SAYFA alanındaki URL'leri kullan — asla URL uydurma. Link metni ürün adı ya da doğal bir öbek olsun ("nemlendirici bir bakım kremi" gibi), "buraya tıklayın" deme.
- Dahili link: ayrıca 2-3 site içi linklenebilecek kelime öbeğini <strong> ile vurgula.
- Sonda 3-4 soruluk SSS bölümü ve ardından Kaynakça.

GEO KURALLARI (AI motorlarında — ChatGPT, Perplexity, Google AI Overviews — alıntılanmak için ÇOK ÖNEMLİ):
- ALINTILANABİLİR PASAJ: Her H2 başlığı bir soruya cevap verir gibi kurulsun; başlığın hemen altındaki İLK 1-2 CÜMLE o soruyu tek başına, net ve tam cevaplasın (AI motorları bu kendi kendine yeten blokları alıntılar). Detay/örnek sonrasına gelsin.
- KENDİ KENDİNE YETEN CÜMLELER: Kilit cümleler bağlamdan koparıldığında bile anlamlı olsun ("Bu"/"o"/"yukarıdaki" ile başlama; öznesi belli olsun). Alıntılanınca eksik durmasın.
- NET BİÇİM: Adım/karşılaştırma/liste anlatırken <ul>/<ol> ve gerektiğinde <table> kullan (AI motorları yapılandırılmış içeriği tercih eder). Somut sayı/oran/süre ver ("14 gün", "%2") — belirsiz ifadeden ("bir süre sonra") kaçın.
- E-E-A-T: İddiaları kaynağa bağla, deneyim/uzmanlık sinyali ver; abartı yerine ölçülü ve doğrulanabilir dilinle güven ver.
- Not: Metnin AI yardımıyla yazılmış olması sıralamayı/alıntılanmayı DÜŞÜRMEZ; belirleyici olan bu netlik ve faydadır. Filigran/gizleme çabası GEREKMEZ.

KAYNAK:
- Bilgileri dünyaca ünlü medikal sitelerden al (Mayo Clinic, Cleveland Clinic, AAD, üniversite/PubMed yayınları). Kaynakça'da en az 4 kaynağı gerçek <a href> linkleriyle ver.

MARKA KURALLARI (${BRAND} — ÇOK ÖNEMLİ):
- ASLA "eczacı formülü / eczacı geliştirdi / eczacı imzalı" gibi ifadeler KULLANMA (doğru değil).
- Bunun yerine: "dermokozmetik", "dermatolog onaylı", "klinik test edilmiş" gibi ifadeler kullan.
- Abartılı sağlık iddiası verme; tedavi vaadi etme.

ÇIKTI BİÇİMİ — ÇOK ÖNEMLİ (Shopify'a doğrudan yapıştırılacak):
Yanıtı TAM OLARAK aşağıdaki bölüm ayraçlarıyla ver. Ayraçlar satır başında ve birebir aynı olsun.
JSON veya kod bloğu (\`\`\`) KULLANMA. Ayraçlardan önce/sonra başka açıklama yazma.

===TITLE===
Yazının başlığı (60 karakteri geçmesin)
===META===
160 karakteri geçmeyen, anahtar kelimeli meta açıklaması
===EXCERPT===
Blog listesinde görünecek 1-2 cümlelik özet
===TAGS===
etiket1, etiket2, etiket3
===BODY===
(yazının gövdesi — SADECE HTML)
===FAQ===
S: Birinci soru
C: Birinci sorunun cevabı (düz metin, tek satır)
S: İkinci soru
C: İkinci sorunun cevabı
===END===

bodyHtml KURALLARI (kesinlikle uy):
- ASLA <h1> KULLANMA. Shopify başlığı zaten H1 olarak basar; ikinci bir H1 SEO hatası olur. Bölümler <h2>, alt bölümler <h3>.
- Yalnız şu etiketleri kullan: <h2> <h3> <p> <ul> <ol> <li> <strong> <em> <a href> <blockquote> <table> <thead> <tbody> <tr> <th> <td>
- Markdown YAZMA (##, **, [](), - gibi işaretler kesinlikle olmasın). Her şey HTML etiketi olsun.
- Satır içi style, class, id, script veya <div> KULLANMA. Sade semantik HTML.
- Tırnak işaretlerinde düz " kullan. JSON içinde geçerli biçimde kaçır (escape et).
- SSS bölümünü de bodyHtml içine <h2>Sık Sorulan Sorular</h2> ve her soru <h3>, cevabı <p> olacak şekilde ekle (faq alanıyla aynı içerik).
- Kaynakça bölümünü <h2>Kaynakça</h2> ve <ul><li><a href="...">Kaynak adı</a></li></ul> biçiminde ekle.`;

// Bölüm ayraçlarını ayrıştır. (JSON kullanılmıyor: uzun HTML'de ham satır sonları
// geçersiz JSON üretip parse'ı kırıyordu — ayraçlar kaçış gerektirmez.)
function parseBolumler(txt) {
  let s = (txt || '').trim();
  const fence = s.match(/```(?:html|json)?\s*([\s\S]*?)```/);
  if (fence && fence[1].includes('===BODY===')) s = fence[1].trim();
  if (!s.includes('===BODY===')) return null;
  const al = (ad, sonrakiler) => {
    const re = new RegExp(`===${ad}===\\s*([\\s\\S]*?)\\s*(?====(?:${sonrakiler.join('|')})===|$)`);
    const m = s.match(re);
    return m ? m[1].trim() : '';
  };
  return {
    title: al('TITLE', ['META', 'EXCERPT', 'TAGS', 'BODY', 'FAQ', 'END']),
    metaDescription: al('META', ['EXCERPT', 'TAGS', 'BODY', 'FAQ', 'END']),
    excerpt: al('EXCERPT', ['TAGS', 'BODY', 'FAQ', 'END']),
    tagsRaw: al('TAGS', ['BODY', 'FAQ', 'END']),
    bodyHtml: al('BODY', ['FAQ', 'END']),
    faqRaw: al('FAQ', ['END']),
  };
}

// "S: soru / C: cevap" satırlarını çiftlere çevir
function parseFaq(raw) {
  const out = [];
  let q = null;
  for (const line of (raw || '').split(/\r?\n/)) {
    const t = line.trim();
    const ms = t.match(/^S\s*[:：]\s*(.+)$/i);
    const mc = t.match(/^C\s*[:：]\s*(.+)$/i);
    if (ms) q = ms[1].trim();
    else if (mc && q) { out.push({ q, a: mc[1].trim() }); q = null; }
  }
  return out;
}

// Gövdede kalmış olabilecek Markdown kalıntılarını ve yasak etiketleri temizle
function temizle(html) {
  let h = (html || '').trim();
  h = h.replace(/^```(?:html)?\s*/i, '').replace(/```$/,'').trim();
  h = h.replace(/<\/?(script|style|div|span|section|article|body|html|head)\b[^>]*>/gi, '');
  h = h.replace(/\s(?:style|class|id)="[^"]*"/gi, '');
  // H1 -> H2 (Shopify başlığı zaten H1)
  h = h.replace(/<(\/?)h1\b/gi, '<$1h2');
  return h.trim();
}

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function POST(req) {
  try {
    const deny = await denyUnlessOwner(); if (deny) return deny;
    const { title, keyword, url, intent } = await req.json();
    const prod = url ? (/^https?:\/\//i.test(url) ? url : SITE + url) : SITE;

    // Katalogdan GERÇEK ürün URL'leri (handle sync'le dolar) — model link uydurmasın diye
    // yalnız bu liste + verilen URL kullanılabilir. Handle henüz boşsa liste boş kalır,
    // eski davranış (tek URL) geçerli olur.
    let urunListesi = '';
    try {
      const supabase = createClient();
      const { data: kat } = await supabase.from('shopify_catalog')
        .select('title,handle').eq('status', 'ACTIVE').not('handle', 'is', null).limit(400);
      const tekil = new Map();
      for (const r of kat || []) if (r.handle && !tekil.has(r.handle)) tekil.set(r.handle, r.title);
      if (tekil.size) {
        urunListesi = '\n\nLİNK VERİLEBİLECEK ÜRÜNLER (yalnız bu URL\'leri kullan, uydurma):\n'
          + [...tekil.entries()].map(([h, t]) => `- ${t}: ${SITE}/products/${h}`).join('\n');
      }
    } catch { /* katalog yoksa tek URL ile devam */ }

    const user = `KONU: ${title}\nANA ANAHTAR KELİME: ${keyword}\nİÇERİK TİPİ: ${intent || 'Bilgi'}\nİLGİLİ ÜRÜN/SAYFA URL: ${prod}${urunListesi}\n\nYukarıdaki tüm kurallara uyarak konuyla ilgili tam blog yazısını üret ve SADECE belirtilen JSON biçiminde döndür.`;

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 8000, system: SYSTEM, messages: [{ role: 'user', content: user }] }),
    });
    const d = await res.json();
    if (d.error) return Response.json({ error: d.error.message }, { status: 500 });
    const raw = d.content?.[0]?.text || '';

    const p = parseBolumler(raw);
    if (!p || !p.bodyHtml) {
      // Beklenen biçim gelmediyse: ham metni gövde olarak ver, panel yine de kullanılabilir kalsın
      return Response.json({
        title: title || '', metaDescription: '', excerpt: '', tags: [],
        bodyHtml: temizle(raw), faq: [], schema: '',
        warning: 'Yanıt beklenen biçimde gelmedi; gövde ham olarak verildi, kontrol et.',
      });
    }

    const bodyHtml = temizle(p.bodyHtml);
    const faq = parseFaq(p.faqRaw);
    const bugun = new Date().toISOString().slice(0, 10);

    // JSON-LD: BlogPosting + (varsa) FAQPage — @graph ile tek blok
    const graph = [{
      '@type': 'BlogPosting',
      headline: p.title || title || '',
      description: p.metaDescription || '',
      inLanguage: 'tr-TR',
      datePublished: bugun,
      dateModified: bugun,
      author: { '@type': 'Organization', name: BRAND, url: SITE },
      publisher: { '@type': 'Organization', name: BRAND, url: SITE },
      mainEntityOfPage: { '@type': 'WebPage', '@id': 'BURAYA_YAZI_URL' },
    }];
    if (faq.length) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: faq.map((f) => ({
          '@type': 'Question', name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      });
    }
    const schema = '<script type="application/ld+json">\n'
      + JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2)
      + '\n</script>';

    return Response.json({
      title: p.title || title || '',
      metaDescription: p.metaDescription || '',
      excerpt: p.excerpt || '',
      tags: (p.tagsRaw || '').split(',').map((t) => t.trim()).filter(Boolean).slice(0, 8),
      bodyHtml, faq, schema,
      kelime: bodyHtml.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length,
    });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
