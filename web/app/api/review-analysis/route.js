import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';

export const maxDuration = 90;
export const dynamic = 'force-dynamic';

const SYSTEM = `Sen mineaderm'in (Türkiye dermokozmetik cilt/saç bakım markası) ürün geliştirme + içerik + müşteri deneyimi uzmanısın. Aşağıdaki GERÇEK Trendyol olumsuz ürün yorumlarını analiz edip markaya SOMUT, uygulanabilir bir aksiyon planı çıkaracaksın.

GÖREV: Olumsuz yorumları TEMALARA grupla. Her tema için şunları ver:
1. **Tema başlığı** + kaç yoruma denk geliyor (yaklaşık) + en çok etkilenen ürün(ler).
2. **Kök sebep kategorisi** — şunlardan biri: [İÇERİK/KONUMLANDIRMA] (açıklama yanlış beklenti yaratıyor) · [PAKETLEME/OPERASYON] (kargo/ambalaj/yanlış ürün) · [ÜRÜN/FORMÜLASYON] (gerçek ürün geri bildirimi) · [BEKLENTİ/KULLANIM] (doğru kullanılmamış).
3. **Aksiyon** — net adım: ürün açıklamasına EKLENECEK cümle örneği, görsel/video önerisi, paketleme değişikliği, operasyon kontrolü veya ürün ekibine iletilecek formülasyon notu. Mümkün olduğunca SOMUT (kopyalanıp kullanılabilir cümle yaz).
4. **Örnek public yanıt** — o temadaki yoruma markanın altına yazacağı, sıcak, savunmacı olmayan, çözüm/iletişim sunan kısa yanıt taslağı.

KURALLAR:
- Önceliklendir: en çok yorumu olan + en kolay düzeltilebilen temalar önce. Sonunda "ÖNCELİK SIRASI" maddesi ver.
- Olumsuzu İNKAR ETME; gerçek temaya göre içerik/operasyon/ürün düzeltmesi öner.
- mineaderm YASAK iddialar: "eczacı formülü/geliştirdi/imzalı" ASLA. Doğru: dermatolog tavsiyeli, dermokozmetik, klinik test. Abartılı sağlık iddiası yok.
- İletişimde SADECE info@mineaderm.com. Uydurma adres/telefon yok.
- Markdown başlık + madde kullan, Türkçe, net ve kısa. Genel-geçer değil mineaderm'e özel.`;

export async function POST() {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });

    const { data: neg } = await supabase.from('reviews').select('rating,body,product_title')
      .eq('source', 'trendyol').lte('rating', 3).not('body', 'is', null).order('rating', { ascending: true }).limit(120);
    if (!neg?.length) return Response.json({ error: 'Analiz edilecek olumsuz yorum yok (önce Ürün Değerlendirmeleri raporunu yükle).' }, { status: 400 });

    const { data: low } = await supabase.from('products').select('title,ty_avg_rating,ty_review_count').gte('ty_review_count', 5).lt('ty_avg_rating', 4.2).order('ty_avg_rating', { ascending: true }).limit(12);

    const lines = neg.map((r) => `[${r.rating}★] ${(r.product_title || '').split('/')[0].trim().slice(0, 35)}: "${(r.body || '').replace(/\s+/g, ' ').slice(0, 160)}"`).join('\n');
    const lowLine = (low || []).map((p) => `${p.title.split('/')[0].trim().slice(0, 35)} (${Number(p.ty_avg_rating).toFixed(1)}★, ${p.ty_review_count})`).join('; ');
    const userMsg = `DÜŞÜK PUANLI ÜRÜNLER: ${lowLine || '-'}\n\n=== OLUMSUZ YORUMLAR (${neg.length}) ===\n${lines}\n=== /YORUMLAR ===\n\nBu yorumları temalara grupla ve mineaderm'e özel detaylı aksiyon planı + örnek yanıtlar üret.`;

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
    if (t?.id) await supabase.from('review_analysis').upsert({ tenant_id: t.id, body, updated_at }, { onConflict: 'tenant_id' });
    return Response.json({ ok: true, body, updated_at });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
