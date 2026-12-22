import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';

export const maxDuration = 120;
export const dynamic = 'force-dynamic';

const BRAND = process.env.FIRM_NAME || 'Mineaderm';
const SITE = (process.env.SITE_URL || 'https://mineaderm.com').replace(/\/$/, '');

const SYSTEM = `Sen bir Türk dermokozmetik markasının pazaryeri listeleme uzmanısın.
Sana bir SET (bundle) için bileşen ürünlerin gerçek bilgileri verilecek. Trendyol, Hepsiburada ve
Shopify'a doğrudan girilebilecek eksiksiz bir ürün listelemesi hazırla.

MARKA KURALLARI (ÇOK ÖNEMLİ):
- "eczacı formülü / eczacı geliştirdi / eczacı imzalı" ifadelerini ASLA kullanma (doğru değil).
- Doğru konumlandırma: dermokozmetik, dermatolog tavsiyeli, klinik test edilmiş.
- Tedavi vaadi verme, hastalık iyileştirme iddiası kurma. "yardımcı olur", "görünümünü azaltır",
  "destekler" gibi uyumlu ifadeler kullan.
- Rakip marka adı geçirme.

PAZARYERİ KURALLARI:
- Trendyol başlığı: marka ile başlar, en fazla 100 karakter, anahtar kelime önde, ölçü/adet içerir.
- Hepsiburada başlığı benzer ama biraz daha kısa olabilir.
- Açıklamada HTML yalnız <p> <ul> <li> <strong> <br> etiketleri; style/class/script YOK.
- Madde işaretleri kısa ve fayda odaklı olsun (özellik değil, sonuç anlat).

ÇIKTI BİÇİMİ — TAM OLARAK bu ayraçlarla ver. JSON veya kod bloğu KULLANMA.
Ayraçlar satır başında ve birebir aynı olsun. Öncesinde/sonrasında açıklama yazma.

===TY_BASLIK===
Trendyol ürün başlığı (maks 100 karakter)
===HB_BASLIK===
Hepsiburada ürün başlığı (maks 100 karakter)
===WEB_BASLIK===
Web sitesi (Shopify) ürün başlığı — daha kısa ve şık olabilir
===KISA===
Tek cümlelik satış vaadi (maks 160 karakter)
===MADDELER===
- Fayda odaklı madde 1
- Fayda odaklı madde 2
- Fayda odaklı madde 3
- Fayda odaklı madde 4
- Fayda odaklı madde 5
===ACIKLAMA_HTML===
(Shopify/HB için ürün açıklaması — SADECE HTML. Set içeriği, kimin için uygun olduğu,
kullanım sırası ve neden birlikte kullanılması gerektiği. En az 200 kelime.)
===KULLANIM===
Kullanım sırası: sabah/akşam adım adım, tek satırda kısa
===META_BASLIK===
SEO başlığı (maks 60 karakter)
===META_ACIKLAMA===
SEO meta açıklaması (maks 160 karakter)
===ANAHTAR===
anahtar kelime 1, anahtar kelime 2, anahtar kelime 3, anahtar kelime 4, anahtar kelime 5
===KATEGORI===
Önerilen pazaryeri kategorisi
===STOK_KODU===
Set için önerilen stok kodu (SET- ile başlayan, kısa)
===END===`;

function bolumler(txt) {
  let s = (txt || '').trim();
  const f = s.match(/```(?:\w+)?\s*([\s\S]*?)```/);
  if (f && f[1].includes('===TY_BASLIK===')) s = f[1].trim();
  if (!s.includes('===ACIKLAMA_HTML===')) return null;
  const sirali = ['TY_BASLIK', 'HB_BASLIK', 'WEB_BASLIK', 'KISA', 'MADDELER', 'ACIKLAMA_HTML',
                  'KULLANIM', 'META_BASLIK', 'META_ACIKLAMA', 'ANAHTAR', 'KATEGORI', 'STOK_KODU', 'END'];
  const out = {};
  sirali.slice(0, -1).forEach((ad, i) => {
    const kalan = sirali.slice(i + 1).join('|');
    const m = s.match(new RegExp(`===${ad}===\\s*([\\s\\S]*?)\\s*(?====(?:${kalan})===|$)`));
    out[ad] = m ? m[1].trim() : '';
  });
  return out;
}

const temizle = (h) => (h || '')
  .replace(/^```(?:html)?\s*/i, '').replace(/```$/, '')
  .replace(/<\/?(script|style|div|span|section|h1)\b[^>]*>/gi, '')
  .replace(/\s(?:style|class|id)="[^"]*"/gi, '').trim();

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });

    const { urunler = [], senaryo_ad, senaryo_aciklama, indirim = 10 } = await req.json();
    const adlar = urunler.filter(Boolean);
    if (!adlar.length) return Response.json({ error: 'Ürün yok' }, { status: 400 });

    // Bileşenlerin gerçek bilgilerini getir (ad eşleşmesi karakter varyantlarına dayanıklı)
    const { data: hepsi } = await supabase.from('products')
      .select('title,description,category,brand,sale_price,barcode,attributes');
    const anahtar = (s) => (s || '').split('/')[0]
      .replace(/[Șş̧Ş]/g, 'ş').replace(/[İIı]/g, 'i').replace(/[Ț]/g, 't')
      .toLocaleLowerCase('tr').replace(/[^a-zçğıöşü0-9]/g, '');
    const harita = {};
    for (const p of hepsi || []) { const k = anahtar(p.title); if (k && !harita[k]) harita[k] = p; }
    const keys = Object.keys(harita);
    const bul = (ad) => {
      const k = anahtar(ad);
      if (harita[k]) return harita[k];
      const on = k.slice(0, 22);
      const e = on.length >= 12 ? keys.find((x) => x.startsWith(on) || on.startsWith(x.slice(0, 22))) : null;
      return e ? harita[e] : null;
    };

    const bilesenler = adlar.map((ad) => {
      const p = bul(ad);
      return {
        ad: p?.title || ad,
        kategori: p?.category || null,
        fiyat: p ? Number(p.sale_price) || null : null,
        barkod: p?.barcode || null,
        aciklama: (p?.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 700) || null,
        ozellikler: (p?.attributes || []).slice(0, 12).map((a) => `${a.name}: ${a.value}`),
      };
    });

    const fiyatlar = bilesenler.map((b) => b.fiyat).filter(Boolean);
    const toplam = fiyatlar.length === bilesenler.length ? fiyatlar.reduce((a, b) => a + b, 0) : null;
    const setFiyat = toplam ? Math.round(toplam * (1 - indirim / 100)) : null;

    const msg = `MARKA: ${BRAND}\nSET ADI (öneri): ${senaryo_ad || '-'}\nSET FİKRİ: ${senaryo_aciklama || '-'}
SET BİLEŞENLERİ (${bilesenler.length} ürün):
${JSON.stringify(bilesenler, null, 1)}

FİYAT: Bileşenlerin toplamı ${toplam ?? 'bilinmiyor'} TL. Önerilen set fiyatı ${setFiyat ?? 'bilinmiyor'} TL (%${indirim} indirim).
Bu set için tam listelemeyi belirtilen ayraç biçiminde üret.`;

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 4000, system: SYSTEM, messages: [{ role: 'user', content: msg }] }),
    });
    const d = await res.json();
    if (d.error) return Response.json({ error: d.error.message }, { status: 500 });
    const p = bolumler(d.content?.[0]?.text || '');
    if (!p) return Response.json({ error: 'Yanıt beklenen biçimde gelmedi, tekrar dene.' }, { status: 500 });

    return Response.json({
      tyBaslik: p.TY_BASLIK, hbBaslik: p.HB_BASLIK, webBaslik: p.WEB_BASLIK,
      kisa: p.KISA, maddeler: p.MADDELER, aciklamaHtml: temizle(p.ACIKLAMA_HTML),
      kullanim: p.KULLANIM, metaBaslik: p.META_BASLIK, metaAciklama: p.META_ACIKLAMA,
      anahtar: p.ANAHTAR, kategori: p.KATEGORI, stokKodu: p.STOK_KODU,
      bilesenler: bilesenler.map((b) => ({ ad: b.ad, fiyat: b.fiyat, barkod: b.barkod })),
      toplam, setFiyat, indirim,
    });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
