import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';

export const maxDuration = 90;
export const dynamic = 'force-dynamic';

const SYSTEM = `Sen mineaderm'in (Türkiye dermokozmetik markası) Hepsiburada reklam stratejistisin. Aşağıdaki GÜNCEL Hepsiburada verisine (ürün bazında satış adedi, ciro, ödenen komisyon, komisyon sonrası net, güncel fiyat, stok, listing durumu) + Hepsiburada reklam best practice'lerine dayanarak SOMUT reklam tavsiyeleri vereceksin.

=== HEPSİBURADA REKLAM BEST PRACTICE (2026, kozmetik) ===
- Model: HepsiAd Sponsorlu Ürün (CPC). Ürünü Hepsiburada arama/kategori sonuçlarında üst sıraya taşır. Buybox'ı olan (satışta, kilitsiz) ürünlerde çalışır — pasif/stoksuz/kilitli listinge reklam anlamsız.
- ÜRÜN SEÇİMİ: komisyon sonrası NET marjı iyi + talebi kanıtlı (satışı olan) + stoğu yeterli ürünü seç. Yüksek komisyonlu (≥%18) ürünlerde reklam maliyeti + komisyon marjı yiyebilir — dikkatli bütçele.
- BÜTÇE: reklam harcamasını ürünün net marjının %10-15 bandında tut. Net'i düşük/negatif ürüne reklam verme.
- Küçük bütçeyle TEST → kazananı kademeli artır.
- LİSTİNG ÖNCE: reklamdan önce ürün SATIŞTA ve kilitsiz olmalı. Pasif (ByMerchant/DuplicateProduct) ya da stoksuz ürünü önce düzelt.
- Buybox: HepsiAd buybox'ı olan satıcıda görünür. Buybox kaybındaysa fiyat/kargo/puan iyileştir, sonra reklamla.
- Hızlı devir eden (yüksek adet) + iyi net marjlı ürün en iyi reklam adayı. Tek-tük satan, düşük marjlı ürüne bütçe yakma.
- Kozmetikte puan/yorum dönüşümü etkiler; yorumu az ama marjı iyi ürünü reklamla görünür yapıp yorum biriktir.
=== /BEST PRACTICE ===

KURALLAR:
- Çıktı: (1) "Önce reklama AÇ" 3-5 ürün (neden: net marj + kanıtlı talep + stok yeterli, önerilen günlük bütçe bandı ₺), (2) "Önce DÜZELT sonra reklam" (pasif/stoksuz/kilitli/yüksek komisyon), (3) "Reklam VERME / kaçın" (düşük/negatif net marj, tek-tük satış), (4) genel bütçe & ölçüm kuralı.
- Somut: ürün adı + rakam (adet, net marj, komisyon %) + net aksiyon. mineaderm'e özel.
- mineaderm yasak: "eczacı formülü/geliştirdi" deme. markdown başlık + madde kullan, kısa tut.
- Reklam Hepsiburada satıcı panelinden (HepsiAd) manuel uygulanır — API yok; sen stratejiyi ver.`;

function tl(n) { return Number(n || 0).toLocaleString('tr-TR') + '₺'; }

export async function POST() {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });

    const { data: items } = await supabase.from('hb_order_items').select('hb_sku,title,quantity,total_price,commission,commission_rate,status').limit(5000);
    const { data: listings } = await supabase.from('hb_listings').select('hb_sku,title,price,stock,is_salable,is_locked,deactivation_reasons').limit(500);

    const sold = (items || []).filter((i) => (i.status || '').toLowerCase() !== 'cancelled');
    const byProd = {};
    for (const i of sold) {
      const k = i.hb_sku || i.title || '—';
      const p = (byProd[k] ||= { title: i.title, units: 0, revenue: 0, commission: 0, rate: Number(i.commission_rate) });
      p.units += Number(i.quantity || 0); p.revenue += Number(i.total_price || 0); p.commission += Number(i.commission || 0);
      if (!p.title && i.title) p.title = i.title;
    }
    const lmap = {};
    for (const l of listings || []) if (l.hb_sku) lmap[l.hb_sku] = l;

    const top = Object.entries(byProd).map(([sku, p]) => {
      const l = lmap[sku] || {};
      const net = p.revenue - p.commission;
      const rate = p.revenue ? (p.commission / p.revenue) * 100 : p.rate;
      return { title: p.title || sku, units: p.units, revenue: Math.round(p.revenue), net: Math.round(net), rate: rate.toFixed(1),
        price: l.price, stock: l.stock, salable: l.is_salable, locked: l.is_locked, deact: l.deactivation_reasons };
    }).sort((a, b) => b.revenue - a.revenue).slice(0, 25);

    const passive = (listings || []).filter((l) => !l.is_salable).map((l) => `${l.title || l.hb_sku} (${l.deactivation_reasons || 'pasif'})`);
    const oos = (listings || []).filter((l) => l.is_salable && !l.stock).map((l) => l.title || l.hb_sku);

    const ctx = [
      `SATIŞ + MARJ (ürün · adet · ciro · komisyon% · net):`,
      ...top.map((t) => `- ${t.title} · ${t.units} adet · ${tl(t.revenue)} · %${t.rate} kom · net ${tl(t.net)} · fiyat ${t.price ? tl(t.price) : '?'} · stok ${t.stock ?? '?'}${t.salable ? '' : ' · PASİF'}${t.locked ? ' · KİLİTLİ' : ''}`),
      passive.length ? `\nPASİF LİSTİNGLER (reklamdan önce düzelt): ${passive.join('; ')}` : '',
      oos.length ? `\nSTOKSUZ (satışta): ${oos.join('; ')}` : '',
    ].filter(Boolean).join('\n');

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 1500, system: SYSTEM,
        messages: [{ role: 'user', content: `=== GÜNCEL HEPSİBURADA VERİSİ ===\n${ctx}\n=== /VERİ ===\n\nBu veriye göre mineaderm için Hepsiburada (HepsiAd) reklam tavsiyelerini ver.` }] }),
    });
    const d = await res.json();
    if (d.error) return Response.json({ error: d.error.message }, { status: 500 });
    const body = d.content?.[0]?.text || '';
    const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
    const updated_at = new Date().toISOString();
    if (t?.id) await supabase.from('hb_ad_advice').upsert({ tenant_id: t.id, body, updated_at }, { onConflict: 'tenant_id' });
    return Response.json({ ok: true, body, updated_at });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
