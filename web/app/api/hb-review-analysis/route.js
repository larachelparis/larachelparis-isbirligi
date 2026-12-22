import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';

export const maxDuration = 90;
export const dynamic = 'force-dynamic';

const SYSTEM = `Sen mineaderm'in (Türkiye dermokozmetik cilt/saç bakım markası) ürün geliştirme + içerik + müşteri deneyimi uzmanısın. Aşağıdaki GERÇEK Hepsiburada olumsuz ürün yorumlarını analiz edip markaya SOMUT, uygulanabilir bir aksiyon planı çıkaracaksın.

GÖREV: Olumsuz yorumları TEMALARA grupla. Her tema için şunları ver:
1. **Tema başlığı** + kaç yoruma denk geliyor (yaklaşık) + en çok etkilenen ürün(ler).
2. **Kök sebep kategorisi** — [İÇERİK/KONUMLANDIRMA] · [PAKETLEME/OPERASYON] · [ÜRÜN/FORMÜLASYON] · [BEKLENTİ/KULLANIM].
3. **Aksiyon** — net adım: Hepsiburada ürün açıklamasına EKLENECEK cümle örneği, görsel/video önerisi, paketleme değişikliği, operasyon kontrolü veya ürün ekibine formülasyon notu. SOMUT (kopyalanıp kullanılabilir cümle yaz).
4. **Örnek public yanıt** — o temadaki yoruma markanın yazacağı sıcak, savunmacı olmayan kısa yanıt taslağı.

KURALLAR:
- Önceliklendir: en çok yorumu olan + en kolay düzeltilebilen temalar önce. Sonunda "ÖNCELİK SIRASI" maddesi ver.
- Olumsuzu İNKAR ETME; gerçek temaya göre içerik/operasyon/ürün düzeltmesi öner.
- mineaderm YASAK: "eczacı formülü/geliştirdi/imzalı" ASLA. Doğru: dermatolog tavsiyeli, dermokozmetik, klinik test.
- İletişimde SADECE info@mineaderm.com. Uydurma adres/telefon yok.
- Markdown başlık + madde, Türkçe, net ve kısa. mineaderm'e özel.`;

export async function POST() {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });

    const { data: neg } = await supabase.from('reviews').select('rating,body,product_title')
      .eq('source', 'hepsiburada').lte('rating', 3).not('body', 'is', null).order('rating', { ascending: true }).limit(120);
    if (!neg?.length) return Response.json({ error: 'Analiz edilecek olumsuz HB yorumu yok (önce Değerlendirmeler Excel\'ini yükle).' }, { status: 400 });

    const lines = neg.map((r) => `[${r.rating ?? '?'}★] ${(r.product_title || '').split('/')[0].trim().slice(0, 35)}: "${(r.body || '').replace(/\s+/g, ' ').slice(0, 160)}"`).join('\n');
    const userMsg = `=== HEPSİBURADA OLUMSUZ YORUMLARI (${neg.length}) ===\n${lines}\n=== /YORUMLAR ===\n\nBu yorumları temalara grupla ve mineaderm'e özel detaylı aksiyon planı + örnek yanıtlar üret.`;

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 2200, system: SYSTEM, messages: [{ role: 'user', content: userMsg }] }),
    });
    const d = await res.json();
    if (d.error) return Response.json({ error: d.error.message }, { status: 500 });
    const body = d.content?.[0]?.text || '';
    const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
    const updated_at = new Date().toISOString();
    if (t?.id) await supabase.from('hb_review_analysis').upsert({ tenant_id: t.id, body, updated_at }, { onConflict: 'tenant_id' });
    return Response.json({ ok: true, body, updated_at });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
