import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';
import { BRAND } from '../../../lib/brand';

export const maxDuration = 90;
export const dynamic = 'force-dynamic';

const SYSTEM = `Sen ${BRAND.gen} (${BRAND.sector}) influencer pazarlama uzmanısın. Verilen kampanya bilgisiyle, içerik üreticisine gönderilmeye HAZIR, profesyonel bir Türkçe işbirliği brief'i yazacaksın.

BRIEF YAPISI (Markdown):
1. **Kampanya özeti** — 2-3 cümle: marka, ürün(ler), kampanyanın amacı.
2. **Ürün mesajları** — üreticinin MUTLAKA vermesi gereken 3-4 anahtar mesaj (fayda odaklı, abartısız).
3. **İçerik isteği** — format (Reels/TikTok/Story/YouTube), süre, çekim önerileri (ör. kullanım anı "mist moment", öncesi/sonrası hissi, rutin içinde gösterim), hook önerisi 2 adet.
4. **YapılMAyacaklar** — yasaklı ifadeler ve kaçınılacaklar.
5. **Yasal zorunluluk** — içerikte "#işbirliği / Reklam" etiketi ZORUNLU (Ticari Reklam Yönetmeliği); bunu net yaz.
6. **Teslim & onay** — taslak onayı, yayın tarihi penceresi, etiketlenecek hesap (${BRAND.handle}), link/kod.

KURALLAR:
- YASAK iddialar: "eczacı formülü/geliştirdi/imzalı" ASLA; tedavi/iyileştirme vaadi yok ("akneyi tedavi eder" ❌ → "akne eğilimli ciltler için uygundur" ✓). Doğru dil: dermatolog tavsiyeli, dermokozmetik, klinik test edilmiş.
- Gerçekçi ve doğal içerik iste; ezber reklam metni okutma.
- Kısa, net, kopyalanıp doğrudan gönderilebilir olsun. Başına "İşte brief" gibi açıklama YAZMA, doğrudan brief'i ver.`;

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });

    const { products, goal, format, notes } = await req.json();
    if (!products?.trim()) return Response.json({ error: 'Ürün girilmedi.' }, { status: 400 });

    const userMsg = `ÜRÜN(LER): ${products}\nKAMPANYA HEDEFİ: ${goal || 'marka bilinirliği + satış'}\nİÇERİK FORMATI: ${format || 'Instagram Reels + Story'}\nEK NOTLAR: ${notes || '-'}\n\nBu bilgiyle influencer brief'ini üret.`;

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 1600, system: SYSTEM, messages: [{ role: 'user', content: userMsg }] }),
    });
    const d = await res.json();
    if (d.error) return Response.json({ error: d.error.message }, { status: 500 });
    return Response.json({ brief: d.content?.[0]?.text || '' });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
