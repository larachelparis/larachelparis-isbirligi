import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';

export const maxDuration = 90;
export const dynamic = 'force-dynamic';

// /yorumlar sayfasındaki "yorum analizi" kartı. Trendyol'daki review-analysis rotasıyla aynı
// desen; fark: burada TÜM web (Judge.me) yorumları analiz edilir — sadece olumsuzlar değil.
// Amaç: ortak temalar (müşteriler en çok neyi seviyor / neden şikâyet ediyor) + iyileştirme planı.
const SYSTEM = `Sen mineaderm'in (Türkiye dermokozmetik cilt/saç bakım markası) ürün geliştirme + içerik + müşteri deneyimi uzmanısın. Aşağıdaki GERÇEK web sitesi (Judge.me) müşteri yorumlarını analiz edip markaya somut bir değerlendirme çıkaracaksın.

ÇIKTI YAPISI (markdown):
## 💚 Güçlü ortak noktalar
Müşterilerin en sık övdüğü 3-5 tema — her biri için: tema + kaç yoruma denk geldiği (yaklaşık) + hangi ürünlerde yoğunlaştığı + bu övgünün PAZARLAMADA nasıl kullanılacağı (ürün sayfası cümlesi, reklam açısı veya sosyal içerik fikri — kopyalanabilir yaz).

## 🔧 İyileştirme alanları
Şikâyet/eleştiri temaları (en sık + en kolay düzeltilebilen önce) — her biri için:
- Tema + yaklaşık yorum sayısı + etkilenen ürünler
- Kök sebep: [İÇERİK/KONUMLANDIRMA] · [PAKETLEME/OPERASYON] · [ÜRÜN/FORMÜLASYON] · [BEKLENTİ/KULLANIM]
- Somut aksiyon (kopyalanabilir açıklama cümlesi / operasyon adımı / ürün ekibi notu)

## 🎯 Öncelik sırası
En fazla 5 madde, etki × kolaylık sırasıyla.

KURALLAR:
- Yorum azsa abartma; kaç yoruma dayandığını dürüstçe söyle.
- mineaderm YASAK iddialar: "eczacı formülü/geliştirdi/imzalı" ASLA. Doğru: dermatolog tavsiyeli, dermokozmetik, klinik test.
- İletişimde SADECE info@mineaderm.com. Türkçe, net, mineaderm'e özel — genel-geçer tavsiye yok.`;

export async function POST() {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });

    const { data: revs } = await supabase.from('reviews')
      .select('rating,body,product_title,created_at_review')
      .eq('source', 'web').not('body', 'is', null)
      .order('created_at_review', { ascending: false }).limit(200);
    if (!revs?.length) return Response.json({ error: 'Analiz edilecek web yorumu yok.' }, { status: 400 });

    const dagilim = [5, 4, 3, 2, 1].map((s) => `${s}★: ${revs.filter((r) => r.rating === s).length}`).join(' · ');
    const lines = revs.map((r) =>
      `[${r.rating}★] ${(r.product_title || '').split('/')[0].trim().slice(0, 35)}: "${(r.body || '').replace(/\s+/g, ' ').slice(0, 180)}"`).join('\n');
    const userMsg = `PUAN DAĞILIMI: ${dagilim}\n\n=== WEB YORUMLARI (${revs.length}) ===\n${lines}\n=== /YORUMLAR ===\n\nOrtak temaları çıkar: müşteriler en çok neyi seviyor, neden şikâyet ediyor, neleri iyileştirmeliyiz? Yapıya uygun, mineaderm'e özel analiz üret.`;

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
    if (t?.id) await supabase.from('web_review_analysis').upsert({ tenant_id: t.id, body, updated_at }, { onConflict: 'tenant_id' });
    return Response.json({ ok: true, body, updated_at });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
