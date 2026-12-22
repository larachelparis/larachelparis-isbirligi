import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';
import { productDetails } from '../../../lib/productDetails';
import { PLATFORMS, CONTENT_TYPES } from '../../influencer/portalLabels';
import { BRAND } from '../../../lib/brand';

// Proje formu: seçilen ürünlere göre "isterler"i (içerik, aranan profil, brief) AI ile önerir.
// Yanıt yalnız öneridir; forma yazılır, kayıt Kerem "Kaydet" deyince olur.

export const maxDuration = 90;
export const dynamic = 'force-dynamic';

const PLATFORM_KEYS = PLATFORMS.map(([v]) => v);

const SYSTEM = `Sen ${BRAND.gen} (${BRAND.sector}) influencer pazarlama uzmanısın. Sana bir iş birliği projesinin ürünleri ve bilinen alanları verilecek. Görevin, projenin "isterler" alanlarını bu ürünlere uygun biçimde doldurmak.

ÇIKTI: Yalnız tek bir JSON nesnesi döndür; açıklama, markdown, kod bloğu YAZMA. Alanlar:
{
  "summary": "Proje listesinde başlığın altında görünen 1 cümle (en çok 200 karakter), influencer'a hitap eden davet tonu",
  "platforms": ${JSON.stringify(PLATFORM_KEYS)} içinden uygun olanlar (dizi),
  "content_types": ${JSON.stringify(CONTENT_TYPES)} içinden uygun olanlar (dizi, birebir bu yazımla),
  "video_seconds_min": sayı ya da null,
  "video_seconds_max": sayı ya da null,
  "content_count": sayı,
  "delivery_days": ürün ulaştıktan sonra teslim günü (sayı),
  "min_followers": sayı ya da null,
  "skin_types": "Ürünün hitap ettiği cilt tipleri, virgülle (saç ürünüyse boş string)",
  "hair_types": "Saç ürünüyse hitap ettiği saç tipleri/sorunları, virgülle (değilse boş string)",
  "brief": "Anlatılacak noktalar: ürün başına 3-5 madde, her satır '- ' ile başlar; fayda odaklı, abartısız, içerikte geçmesi gereken anahtar mesajlar",
  "dos": "Yapılacaklar: 4-6 madde, '- ' ile; çekim önerileri, kullanım anı, hook örneği, doğal anlatım, #işbirliği/Reklam etiketi zorunluluğu, ${BRAND.handle} etiketi",
  "donts": "Yapılmayacaklar: 4-6 madde, '- ' ile; yasak iddialar ve kaçınılacaklar",
  "hashtags": "${BRAND.handle} ile başlayan, boşlukla ayrılmış etiket ve hashtag'ler (#işbirliği dahil, en çok 8)"
}

KURALLAR:
- YASAK iddialar: "eczacı formülü / eczacı geliştirdi / eczacı imzalı" ASLA yazılmaz. Tedavi/iyileştirme vaadi yok ("akneyi tedavi eder" yerine "akne eğilimli ciltler için"). Kullanılabilir dil: dermatolog onaylı, dermokozmetik, klinik test edilmiş.
- PDRN ürünlerinde somon DNA'sı, kaynak ülke, okunuş ya da "insanda var mı" gibi bilgiler YAZILMAZ.
- Ürün bilgisinde olmayan içerik/oran/klinik sonuç UYDURMA; bilmediğin şeyi genel ve doğru tut.
- Verilen mevcut değerler (iş birliği türü, platform vb.) varsa onlarla tutarlı ol; ücretli projede beklentiyi biraz daha yüksek tutabilirsin.
- Türkçe yaz, cümle düzeninde (yalnız ilk harf büyük).`;

function parseJson(text) {
  const s = String(text || '');
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}

const int = (v, max) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : null;
};
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// Modelin döndürdüğünü form alanlarına güvenli biçimde indirger.
function clean(o) {
  return {
    summary: str(o.summary, 400),
    platforms: (Array.isArray(o.platforms) ? o.platforms : []).map(String).filter((p) => PLATFORM_KEYS.includes(p)),
    content_types: (Array.isArray(o.content_types) ? o.content_types : []).map(String).filter((t) => CONTENT_TYPES.includes(t)),
    video_seconds_min: int(o.video_seconds_min, 600),
    video_seconds_max: int(o.video_seconds_max, 1800),
    content_count: int(o.content_count, 20),
    delivery_days: int(o.delivery_days, 90),
    min_followers: int(o.min_followers, 10_000_000),
    skin_types: str(o.skin_types, 200),
    hair_types: str(o.hair_types, 200),
    brief: str(o.brief, 4000),
    dos: str(o.dos, 3000),
    donts: str(o.donts, 3000),
    hashtags: str(o.hashtags, 500),
  };
}

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });

    const body = await req.json();
    const products = (Array.isArray(body.products) ? body.products : [])
      .map((p) => ({ title: str(p?.title, 200), variant_title: str(p?.variant_title, 120), product_id: str(p?.product_id, 80), qty: int(p?.qty, 20) || 1 }))
      .filter((p) => p.title)
      .slice(0, 15);
    if (!products.length) return Response.json({ error: 'Önce en az bir ürün seç.' }, { status: 400 });

    const ids = [...new Set(products.map((p) => p.product_id).filter((id) => /^gid:\/\/shopify\/Product\/\d+$/.test(id)))];
    const details = await productDetails(ids);

    const productText = products.map((p, i) => {
      const d = details[p.product_id];
      const lines = [`${i + 1}. ${p.title}${p.variant_title ? ` — ${p.variant_title}` : ''} (adet ${p.qty})`];
      if (d?.type) lines.push(`   Tür: ${d.type}`);
      if (d?.tags?.length) lines.push(`   Etiketler: ${d.tags.join(', ')}`);
      if (d?.desc) lines.push(`   Açıklama: ${d.desc}`);
      return lines.join('\n');
    }).join('\n');

    const k = body.known || {};
    const known = [
      k.title && `Proje başlığı: ${str(k.title, 160)}`,
      `İş birliği türü: ${k.collab_type === 'paid' ? 'ücretli' : 'ürün karşılığı'}`,
      k.platforms?.length && `Şu an seçili platformlar: ${k.platforms.join(', ')}`,
      k.notes && `Ek not: ${str(k.notes, 500)}`,
    ].filter(Boolean).join('\n');

    const userMsg = `ÜRÜNLER:\n${productText}\n\nBİLİNENLER:\n${known}\n\nBu projenin isterlerini JSON olarak doldur.`;

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 2500, system: SYSTEM, messages: [{ role: 'user', content: userMsg }] }),
    });
    const d = await res.json();
    if (d.error) return Response.json({ error: d.error.message }, { status: 500 });
    const parsed = parseJson(d.content?.find((c) => c.type === 'text')?.text);
    if (!parsed) return Response.json({ error: 'AI yanıtı okunamadı, tekrar dene.' }, { status: 502 });
    return Response.json({ fields: clean(parsed), usedDetails: Object.keys(details).length });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
