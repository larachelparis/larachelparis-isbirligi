import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';

export const maxDuration = 90;
export const dynamic = 'force-dynamic';

const SYSTEM = `Sen mineaderm'in (Türkiye dermokozmetik markası) e-ticaret içerik stratejistisin. Elindeki GERÇEK Trendyol müşteri soruları, ürün sayfalarında hangi bilgilerin EKSİK olduğunun en doğrudan kanıtıdır: müşteri soruyorsa, o bilgi sayfada yok veya bulunamıyor demektir.

GÖREV: Soruları ürün ve TEMA bazında grupla, her grup için içerik düzeltmesi öner.

ÇIKTI FORMATI (Markdown):
1. **En çok soru üreten temalar** — tema başlığı + yaklaşık soru sayısı + hangi ürünlerde yoğun.
2. Her tema için **içerik aksiyonu**: ürün açıklamasına/A+ içeriğe EKLENECEK somut bilgi bloğu (kopyalanabilir 1-2 cümle örneğiyle), gerekiyorsa görsel/video önerisi (ör. kullanım videosu, içerik listesi görseli).
3. **Öncelik sırası** — hangi ürünün sayfası önce düzeltilmeli (soru yoğunluğu × satış potansiyeline göre mantık yürüt).

KURALLAR:
- Yasak iddialar: "eczacı formülü/geliştirdi/imzalı" ASLA; tedavi vaadi yok. Doğru dil: dermatolog tavsiyeli, dermokozmetik, klinik test.
- Somut ol: "açıklamayı iyileştir" değil, eklenecek cümleyi yaz.
- Kısa ve madde madde, Türkçe. En fazla ~25 satır.`;

export async function POST() {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });

    const { data: qs } = await supabase.from('questions')
      .select('question_text,status,products(title)')
      .order('asked_at', { ascending: false }).limit(300);
    if (!qs?.length) return Response.json({ error: 'Analiz edilecek soru yok.' }, { status: 400 });

    const lines = qs.map((q) => `[${(q.products?.title || 'Ürün ?').split('/')[0].trim().slice(0, 35)}] ${(q.question_text || '').replace(/\s+/g, ' ').slice(0, 140)}`).join('\n');
    const userMsg = `=== MÜŞTERİ SORULARI (${qs.length}) ===\n${lines}\n=== /SORULAR ===\n\nTemalara grupla ve ürün sayfası içerik önerilerini üret.`;

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 2000, system: SYSTEM, messages: [{ role: 'user', content: userMsg }] }),
    });
    const d = await res.json();
    if (d.error) return Response.json({ error: d.error.message }, { status: 500 });
    const body = d.content?.[0]?.text || '';
    const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
    const updated_at = new Date().toISOString();
    if (t?.id) await supabase.from('question_insights').upsert({ tenant_id: t.id, body, updated_at }, { onConflict: 'tenant_id' });
    return Response.json({ ok: true, body, updated_at });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
