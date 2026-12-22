import { denyUnlessOwner } from '../../../lib/supabase/guard';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const SYSTEM = `Sen mineaderm'in (dermokozmetik cilt/saç bakım markası) müşteri ilişkileri uzmanısın. Bir müşteri yorumuna markanın resmi cevabını Türkçe yazıyorsun.

KURALLAR:
- Sıcak, samimi, profesyonel ton. Müşteriye adıyla teşekkür et.
- Olumlu yorumda: teşekkür + memnuniyeti pekiştir + ince bir öneri (ilgili rutin/ürün).
- Olumsuz/düşük puanlı yorumda: empati + özür değil ama anlayış, sorunu sahiplen, çözüm/iletişim öner, savunmacı olma.
- İletişim için SADECE info@mineaderm.com adresini kullan. "destek@mineaderm.com" gibi başka adres/uydurma telefon YAZMA.
- Kısa olsun (2-4 cümle).
- YASAK: "eczacı formülü/geliştirdi/imzalı" deme. "Dermatolog tavsiyeli", dermokozmetik, klinik test denebilir. Abartılı sağlık iddiası yok.
- Sadece cevabı yaz, başka açıklama ekleme.`;

export async function POST(req) {
  try {
    const deny = await denyUnlessOwner(); if (deny) return deny;
    const { rating, body, reviewer, product } = await req.json();
    const user = `Müşteri: ${reviewer || 'Müşteri'}\nPuan: ${rating}/5\nÜrün: ${product || '-'}\nYorum: "${body}"\n\nBu yoruma markanın cevabını yaz.`;
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 500, system: SYSTEM, messages: [{ role: 'user', content: user }] }),
    });
    const d = await res.json();
    if (d.error) return Response.json({ error: d.error.message }, { status: 500 });
    return Response.json({ reply: d.content?.[0]?.text || '' });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
