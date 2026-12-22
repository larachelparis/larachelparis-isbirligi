import { createClient } from '../../lib/supabase/server';
import { tl, num } from '../../lib/ui';

export const dynamic = 'force-dynamic';

// İçerik sağlığı eşikleri (Trendyol kozmetik listeleme kalitesi)
const MIN_IMG = 3;       // Trendyol ≥5 öneriyor; <3 kritik
const MIN_DESC = 200;    // karakter
const MIN_ATTR = 3;      // özellik sayısı
const MIN_VIS = 60;      // görünürlük puanı

function issues(p) {
  const out = [];
  const img = p.ty_image_count;
  const desc = (p.description || '').trim().length;
  const attr = Array.isArray(p.attributes) ? p.attributes.length : 0;
  if (img != null && img < MIN_IMG) out.push({ k: 'img', t: `${img} görsel`, sev: img === 0 ? 2 : 1 });
  if (desc < MIN_DESC) out.push({ k: 'desc', t: desc === 0 ? 'açıklama yok' : `açıklama ${desc} krktr`, sev: desc === 0 ? 2 : 1 });
  if (attr < MIN_ATTR) out.push({ k: 'attr', t: `${attr} özellik`, sev: 1 });
  if (p.ty_typo_count > 0) out.push({ k: 'typo', t: `${p.ty_typo_count} yazım hatası`, sev: 1 });
  if (p.visibility_score != null && p.visibility_score < MIN_VIS) out.push({ k: 'vis', t: `görünürlük ${p.visibility_score}`, sev: 1 });
  if (!p.approved) out.push({ k: 'appr', t: 'onaysız', sev: 2 });
  return out;
}
const BADGE = { img: ['#eff6ff', '#2563eb'], desc: ['#f0fdf4', '#16a34a'], attr: ['#fef3c7', '#b45309'], typo: ['#fef2f2', '#dc2626'], vis: ['#f5f3ff', '#7c3aed'], appr: ['#fef2f2', '#dc2626'] };

export default async function IcerikSagligi() {
  const supabase = createClient();
  const { data } = await supabase.from('products')
    .select('id,title,description,ty_image_count,attributes,ty_typo_count,visibility_score,approved,sales_revenue_365d,sales_units_30d,sale_price,stock')
    .order('sales_revenue_365d', { ascending: false, nullsFirst: false });
  const prods = (data || []).map((p) => ({ ...p, iss: issues(p) }));
  const withIssues = prods.filter((p) => p.iss.length > 0);

  const n = (k) => prods.filter((p) => p.iss.some((i) => i.k === k)).length;
  const total = prods.length;
  // İçerik sağlık skoru (0-100): sorunsuz ürün oranı ağırlıklı
  const avgIssues = total ? withIssues.reduce((s, p) => s + p.iss.length, 0) / total : 0;
  const healthPct = total ? Math.round((prods.filter((p) => p.iss.length === 0).length / total) * 100) : 0;

  // Öncelik: cirosu yüksek + sorunu çok olan ürünler önce
  const priority = [...withIssues].sort((a, b) =>
    (b.iss.length * (Number(b.sales_revenue_365d) || 1)) - (a.iss.length * (Number(a.sales_revenue_365d) || 1)));

  return (
    <>
      <h1 className="h1" style={{ marginBottom: 4 }}>Ürün içerik sağlığı</h1>
      <p className="sub" style={{ marginBottom: 16 }}>Başlık, açıklama, görsel, özellik, yazım ve görünürlük açısından hangi ürünün listelemesi eksik/güncellenmeli. Cirosu yüksek + sorunu çok ürünler önce düzeltilmeli. Başlık/yazım düzeltmeleri için "Başlık Önerileri" sayfasını kullan.</p>

      <div className="metrics">
        <div className="mc"><p className="l">İçerik sağlığı</p><p className="v" style={{ color: healthPct >= 70 ? '#16a34a' : healthPct >= 40 ? '#d97706' : '#dc2626' }}>%{healthPct}</p></div>
        <div className="mc"><p className="l">Sorunlu ürün</p><p className="v" style={{ color: withIssues.length ? '#d97706' : '#16a34a' }}>{withIssues.length}<span style={{ fontSize: 13, color: '#a8a29e' }}>/{total}</span></p></div>
        <div className="mc"><p className="l">Az görselli (&lt;{MIN_IMG})</p><p className="v" style={{ color: n('img') ? '#2563eb' : '#16a34a' }}>{n('img')}</p></div>
        <div className="mc"><p className="l">Yazım hatalı</p><p className="v" style={{ color: n('typo') ? '#dc2626' : '#16a34a' }}>{n('typo')}</p></div>
      </div>
      <div className="metrics">
        <div className="mc"><p className="l">Kısa/boş açıklama</p><p className="v" style={{ color: n('desc') ? '#d97706' : '#16a34a' }}>{n('desc')}</p></div>
        <div className="mc"><p className="l">Eksik özellik (&lt;{MIN_ATTR})</p><p className="v" style={{ color: n('attr') ? '#b45309' : '#16a34a' }}>{n('attr')}</p></div>
        <div className="mc"><p className="l">Düşük görünürlük (&lt;{MIN_VIS})</p><p className="v" style={{ color: n('vis') ? '#7c3aed' : '#16a34a' }}>{n('vis')}</p></div>
        <div className="mc"><p className="l">Onaysız</p><p className="v" style={{ color: n('appr') ? '#dc2626' : '#16a34a' }}>{n('appr')}</p></div>
      </div>

      <div className="card">
        <h2>Öncelikli düzeltmeler ({priority.length})</h2>
        <p className="sub" style={{ margin: '0 0 8px' }}>Ciro × sorun sayısına göre sıralı — en çok kazandıran ama içeriği eksik ürünler üstte. Ürün adına tıkla → detay + düzeltme.</p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 640 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Ürün</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Ciro (365g)</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Görsel</th>
              <th style={{ fontWeight: 400 }}>İçerik sorunları</th>
            </tr></thead>
            <tbody>
              {priority.map((p) => (
                <tr key={p.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '7px 0', maxWidth: 300 }}>
                    <a href={`/urunler/${p.id}`} style={{ color: '#2563eb' }}>{(p.title || '').split('/')[0].trim().slice(0, 42)}</a>
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{p.sales_revenue_365d ? tl(Math.round(p.sales_revenue_365d)) : '—'}</td>
                  <td style={{ textAlign: 'right', color: (p.ty_image_count ?? 9) < MIN_IMG ? '#2563eb' : '#78716c', fontWeight: (p.ty_image_count ?? 9) < MIN_IMG ? 600 : 400 }}>{p.ty_image_count ?? '—'}</td>
                  <td>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {p.iss.map((i, idx) => {
                        const [bg, c] = BADGE[i.k] || ['#f5f5f4', '#78716c'];
                        return <span key={idx} style={{ fontSize: 11, padding: '1px 7px', borderRadius: 7, background: bg, color: c, fontWeight: i.sev === 2 ? 700 : 500, whiteSpace: 'nowrap' }}>{i.t}</span>;
                      })}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {priority.length === 0 && <p className="sub" style={{ margin: 0 }}>Tüm ürünlerin içeriği eşiklerin üzerinde 🎉</p>}
      </div>

      <p className="sub" style={{ marginTop: 4, fontSize: 11.5 }}>Eşikler: görsel ≥{MIN_IMG} (Trendyol ≥5 önerir), açıklama ≥{MIN_DESC} karakter, özellik ≥{MIN_ATTR}, görünürlük ≥{MIN_VIS}. Görsel sayısı + açıklama günlük ürün senkronundan, yazım hataları yazım denetimi sync'inden gelir.</p>
    </>
  );
}
