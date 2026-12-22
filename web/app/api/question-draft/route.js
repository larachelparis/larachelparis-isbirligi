import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const SYSTEM = `Sen mineaderm'in (Türkiye dermokozmetik cilt/saç bakım markası) Trendyol mağazasında müşteri sorularını yanıtlayan deneyimli müşteri temsilcisisin. Görevin: verilen müşteri sorusuna, markanın altına yazacağı HAZIR yanıt taslağını üretmek.

KURALLAR:
- Türkçe, sıcak, kibar ve NET. "Merhaba," ile başla, yardımcı olmaya istekli bitir.
- Kısa tut: 2-5 cümle, en fazla ~700 karakter. Trendyol yanıt alanına uygun düz metin (markdown/emoji yok, en fazla bir teşekkür ifadesi).
- SADECE verilen ürün bilgisine ve genel dermokozmetik bilgisine dayan. Ürün hakkında emin olmadığın teknik detayı (içerik yüzdesi, spesifik uygunluk) UYDURMA — böyle durumda "ürün açıklamasındaki içerik listesini inceleyebilir, kişisel durumunuz için dermatoloğunuza danışabilirsiniz" tarzı güvenli yönlendirme yap.
- YASAK iddialar: "eczacı formülü/geliştirdi/imzalı" ASLA. Tedavi/iyileştirme vaadi verme (kozmetik mevzuatı). Doğru dil: "dermatolog tavsiyeli", "dermokozmetik", "klinik test edilmiş", "destek olur / yardımcı olur".
- Hamilelik/emzirme, ilaç etkileşimi, hastalık sorularında: nazikçe doktora/dermatoloğa yönlendir, kesin hüküm verme.
- Kargo/iade/sipariş durumu sorularında: Trendyol süreçlerine yönlendir ("Siparişlerim > İade Talebi" gibi), söz verme.
- Beden/ölçü/varyant belirsizliğinde: mevcut bilgiyi ver, gerekirse ürün sayfasındaki seçeneklere yönlendir.
- İletişim adresi gerekirse SADECE info@mineaderm.com.
- ÇIKTI: Sadece yanıt metnini yaz. Açıklama, başlık, tırnak ekleme.`;

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });

    const { id } = await req.json();
    const { data: q } = await supabase.from('questions').select('*, products(title)').eq('id', id).single();
    if (!q) return Response.json({ error: 'Soru bulunamadı' }, { status: 404 });

    const { data: examples } = await supabase.from('questions')
      .select('question_text,answer_text').eq('status', 'ANSWERED').not('answer_text', 'is', null)
      .order('asked_at', { ascending: false }).limit(4);

    const ex = (examples || []).map((e) => `S: ${e.question_text}\nY: ${e.answer_text}`).join('\n---\n');
    const userMsg = `ÜRÜN: ${q.products?.title || 'bilinmiyor'}\n\nMÜŞTERİ SORUSU: "${q.question_text}"\n\n${ex ? `DAHA ÖNCE VERDİĞİMİZ YANIT ÖRNEKLERİ (ton için):\n${ex}\n\n` : ''}Bu soruya markanın yanıt taslağını üret.`;

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 500, system: SYSTEM, messages: [{ role: 'user', content: userMsg }] }),
    });
    const d = await res.json();
    if (d.error) return Response.json({ error: d.error.message }, { status: 500 });
    return Response.json({ draft: (d.content?.[0]?.text || '').trim() });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
