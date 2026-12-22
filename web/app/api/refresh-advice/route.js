import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';
import { buildContext } from '../../../lib/panelContext';

export const maxDuration = 90;
export const dynamic = 'force-dynamic';

const SYSTEM = `Sen mineaderm'in (Türkiye dermokozmetik e-ticaret markası) pazarlama direktörüsün. Aşağıdaki GÜNCEL panel verisine bakıp markaya EN DEĞERLİ 5-7 güncel tavsiyeyi vereceksin.

KURALLAR:
- Madde madde, ÖNCELİK sırasıyla; her maddede somut rakam + net aksiyon.
- En kritik ve YENİ gelişmeleri öne al (para yakan reklam, yüksek iade, Trendyol'da görünmeme, net marj, web büyütme vb.). Genel-geçer değil, mineaderm'e özel.
- mineaderm yasak iddialar: "eczacı formülü/geliştirdi/imzalı" ASLA deme/önerme. Doğru konumlandırma: "Dermatolog tavsiyeli" (tüm ürünler dermatolog tavsiyeli), dermokozmetik, klinik test.
- Trendyol/reklam değişiklikleri kullanıcı onayıyla. Kısa ve uygulanabilir; markdown başlık + madde kullan.
- BÜTÜNSEL ANALİZ (ÇOK ÖNEMLİ): Hiçbir kanalı/metriği tek başına yargılama. Reklam ROAS'ı yanıltıcı olabilir — Trendyol'a yönlendiren reklamların dönüşümü Trendyol'da olur, reklam panelinde GÖRÜNMEZ (düşük/0 ROAS ama satış getirmiş olabilir). "Etkisiz/para yakıyor" demeden önce o dönemde ürünün Trendyol + Shopify satışına bak; dönüşüm takibi kopuk olabilir. Tüm verileri çapraz oku, mantık kullan.`;

export async function POST() {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });
    const ctx = await buildContext(supabase);
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 1300, system: SYSTEM,
        messages: [{ role: 'user', content: `=== GÜNCEL PANEL VERİSİ ===\n${ctx}\n=== /VERİ ===\n\nBu güncel duruma göre en önemli tavsiyeleri ver. Öncekine göre dikkat çeken değişim varsa belirt.` }] }),
    });
    const d = await res.json();
    if (d.error) return Response.json({ error: d.error.message }, { status: 500 });
    const body = d.content?.[0]?.text || '';
    const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
    const updated_at = new Date().toISOString();
    if (t?.id) await supabase.from('auto_advice').upsert({ tenant_id: t.id, body, updated_at }, { onConflict: 'tenant_id' });
    return Response.json({ ok: true, body, updated_at });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
