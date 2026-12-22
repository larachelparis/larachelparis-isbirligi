import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';
import { productDetails, productIds } from '../../../lib/productDetails';
import { CTA_GOALS } from '../../influencer/scriptTemplate';
import { BRAND } from '../../../lib/brand';

// Proje formu: Hook / Hold / CTA senaryo şablonunu AI ile önerir. "Yeni varyasyon" isteğinde
// mevcut senaryo da gönderilir ve farklı bir açı istenir. Yanıt yalnız öneridir; kayıt "Kaydet" ile olur.

export const maxDuration = 90;
export const dynamic = 'force-dynamic';

const MODEL = 'claude-opus-5-5';

const SYSTEM = `Sen ${BRAND.gen} (${BRAND.sector}) kısa video senaristisin. Influencer'lara verilecek Hook / Hold / CTA senaryo şablonunu yazarsın. Reels / TikTok / Shorts dilinde, doğal, influencer'ın kendi ağzından söyleyebileceği gibi yaz.

Bölümler:
- hooks: 3 farklı açılış seçeneği. Her biri ilk 3 saniye için: "shot" (kamerada ne görünür, tek cümle) ve "line" (söylenen ya da ekrana yazılan söz, en çok 12 kelime). Üç seçenek birbirinden farklı açıda olsun (ör. sorun/merak, sonuç/önce-sonra hissi, alışkanlık bozan itiraf).
- hold: orta bölüm akışı, 3-5 madde. Sorun → ürünü kullanma anı (doku, uygulama) → kişisel deneyim → neden bu ürün. Her madde kısa.
- cta: kapanış cümlesi, seçilen CTA hedeflerine uygun, tek net eylem.

KURALLAR:
- YASAK iddialar: "eczacı formülü / eczacı geliştirdi / eczacı imzalı" ASLA yazılmaz. Tedavi/iyileştirme vaadi yok ("akneyi tedavi eder" yerine "akne eğilimli ciltler için"). Kullanılabilir dil: dermatolog onaylı, dermokozmetik, klinik test edilmiş.
- PDRN ürünlerinde somon DNA'sı, kaynak ülke, okunuş ya da "insanda var mı" gibi bilgiler YAZILMAZ.
- Ürün bilgisinde olmayan içerik, oran ya da klinik sonuç UYDURMA. "Kesin sonuç", "mucize", "%100" gibi abartı yok.
- Türkçe yaz, cümle düzeninde (yalnız ilk harf büyük). Emoji kullanma.
- Önceki senaryo verilmişse ondan belirgin biçimde farklı bir açı ve farklı cümleler kullan; aynı hook fikrini tekrarlama.`;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['hooks', 'hold', 'cta'],
  properties: {
    hooks: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['shot', 'line'], properties: { shot: { type: 'string' }, line: { type: 'string' } } },
    },
    hold: { type: 'array', items: { type: 'string' } },
    cta: { type: 'string' },
  },
};

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const int = (v, max) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : null;
};

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });

    const body = await req.json();
    const products = (Array.isArray(body.products) ? body.products : [])
      .map((p) => ({ title: str(p?.title, 200), variant_title: str(p?.variant_title, 120), product_id: str(p?.product_id, 80) }))
      .filter((p) => p.title)
      .slice(0, 15);
    if (!products.length) return Response.json({ error: 'Önce en az bir ürün seç.' }, { status: 400 });
    const details = await productDetails(productIds(products));

    const productText = products.map((p, i) => {
      const d = details[p.product_id];
      return [`${i + 1}. ${p.title}${p.variant_title ? ` — ${p.variant_title}` : ''}`,
        d?.type && `   Tür: ${d.type}`, d?.desc && `   Açıklama: ${d.desc}`].filter(Boolean).join('\n');
    }).join('\n');

    const k = body.known || {};
    const goals = (Array.isArray(k.cta_goals) ? k.cta_goals : []).filter((g) => CTA_GOALS.includes(g));
    const secMin = int(k.video_seconds_min, 600);
    const secMax = int(k.video_seconds_max, 1800);
    const known = [
      k.title && `Proje: ${str(k.title, 160)}`,
      k.platforms?.length && `Platformlar: ${k.platforms.map((p) => str(p, 30)).join(', ')}`,
      k.content_types?.length && `İçerik türleri: ${k.content_types.map((p) => str(p, 40)).join(', ')}`,
      (secMin || secMax) && `Video süresi: ${secMin || '?'}-${secMax || '?'} sn`,
      k.skin_types && `Hedef cilt tipi: ${str(k.skin_types, 200)}`,
      k.brief && `Anlatılacak noktalar:\n${str(k.brief, 1500)}`,
      `CTA hedefleri: ${goals.length ? goals.join(', ') : 'belirtilmedi (en uygununu sen seç)'}`,
      k.notes && `Ek not: ${str(k.notes, 400)}`,
    ].filter(Boolean).join('\n');

    const prev = body.previous || {};
    const prevText = [str(prev.hook_options, 1500), str(prev.hold, 1500), str(prev.cta, 400)].some(Boolean)
      ? `\n\nÖNCEKİ SENARYO (bundan farklı bir varyasyon yaz):\nHook:\n${str(prev.hook_options, 1500)}\nHold:\n${str(prev.hold, 1500)}\nCTA: ${str(prev.cta, 400)}`
      : '';

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'anthropic-beta': 'server-side-fallback-2026-07-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 8000,
        system: SYSTEM,
        fallbacks: 'default',
        output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
        messages: [{ role: 'user', content: `ÜRÜNLER:\n${productText}\n\nPROJE:\n${known}${prevText}\n\nHook / Hold / CTA senaryosunu yaz.` }],
      }),
    });
    const d = await res.json();
    if (d.error) return Response.json({ error: d.error.message }, { status: 502 });
    if (d.stop_reason === 'refusal') return Response.json({ error: 'AI bu isteği yanıtlamadı, tekrar dene.' }, { status: 502 });
    let o = null;
    try { o = JSON.parse(d.content?.find((c) => c.type === 'text')?.text || ''); } catch { /* aşağıda */ }
    if (!o?.hooks?.length) return Response.json({ error: 'AI yanıtı okunamadı, tekrar dene.' }, { status: 502 });

    const hook_options = o.hooks.slice(0, 4)
      .map((h, i) => `${i + 1}) Görüntü: ${str(h.shot, 200)}\n   Söz: “${str(h.line, 160).replace(/^["“]|["”]$/g, '')}”`)
      .join('\n');
    const hold = (o.hold || []).slice(0, 6).map((x) => `- ${str(x, 240).replace(/^[-•]\s*/, '')}`).join('\n');
    return Response.json({ fields: { hook_options, hold, cta: str(o.cta, 300) }, usedDetails: Object.keys(details).length });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
