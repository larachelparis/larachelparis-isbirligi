import { createClient } from '../lib/supabase/server';
import { tl } from '../lib/ui';
import AutoAdvice from './AutoAdvice';
import StatusSelect from './StatusSelect';
import AssigneeMulti from './AssigneeMulti';
import Collapsible from './Collapsible';
import MultiPicker from './MultiPicker';
import SaveButton from './SaveButton';
import { addActionItem, deleteActionItem } from './actions';

export const dynamic = 'force-dynamic';

const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

// Görev bölümü -> ilgili modül sayfası (etikete tıklayınca gider)
const SECTION_ROUTE = {
  'Ürünler': '/urunler', 'Reklamlar': '/reklamlar', 'SEO denetimi': '/seo', 'Web analitiği': '/web',
  'Kanal geliri': '/kanallar', 'Shopify': '/shopify', 'Müşteri': '/musteriler', 'Sosyal': '/sosyal',
  'Pazarlama': '/pazarlama', 'Asistan': '/asistan',
};

export default async function Home({ searchParams }) {
  const kisi = searchParams?.kisi ? Number(searchParams.kisi) : null;
  const supabase = createClient();
  const buAy = AY[new Date().getMonth()];
  const { count: urun } = await supabase.from('products').select('*', { count: 'exact', head: true });
  const { count: kelime } = await supabase
    .from('keyword_opportunities').select('*', { count: 'exact', head: true }).neq('action', 'var');
  const { data: zirve } = await supabase
    .from('products').select('id,title,sales_revenue_30d')
    .eq('season_peak', buAy).order('sales_revenue_30d', { ascending: false }).limit(6);

  const { data: items } = await supabase.from('action_items').select('*').order('rank', { ascending: true }).order('id', { ascending: true });
  const { data: members } = await supabase.from('team_members').select('id,name').eq('active', true).order('name', { ascending: true });
  const memById = Object.fromEntries((members || []).map((m) => [m.id, m.name]));
  const { data: advice } = await supabase.from('auto_advice').select('body,updated_at').limit(1).maybeSingle();
  const { data: bbLost } = await supabase.from('products').select('title').eq('ty_multiseller', true).neq('ty_buybox_order', 1);
  const { data: viewRows } = await supabase.from('products').select('title,ty_views,ty_conversion_rate,ty_report_synced_at').not('ty_views', 'is', null);
  const { data: smRow } = await supabase.from('seller_metrics').select('captured_at').order('captured_at', { ascending: false }).limit(1).maybeSingle();
  const { data: srRow } = await supabase.from('products').select('ty_sales_report_at').not('ty_sales_report_at', 'is', null).order('ty_sales_report_at', { ascending: false }).limit(1).maybeSingle();
  const { data: promoRow } = await supabase.from('promotions').select('captured_at').order('captured_at', { ascending: false }).limit(1).maybeSingle();
  const { data: shRaw } = await supabase.rpc('sales_hours');

  // Modül aksiyonları — alt menülerdeki canlı sinyallerden türetilir (tek tek sayfa gezmeden görünsün)
  const [{ data: tySum }, { count: qWait }, { data: hbSum }, { count: hbBbLost },
         { count: shopOos }, { count: seoEksik }, { data: blogRows }, { data: socAcc },
         { count: oppFire }, { count: negRev }, { count: kelimeYakin }] = await Promise.all([
    supabase.from('ty_summary').select('orders_created,orders_returned').maybeSingle(),
    supabase.from('questions').select('*', { count: 'exact', head: true }).eq('status', 'WAITING_FOR_ANSWER'),
    supabase.from('hb_summary').select('orders_open,listings_out_of_stock,listings_passive,listings_locked').maybeSingle(),
    supabase.from('hb_buybox').select('*', { count: 'exact', head: true }).neq('our_rank', 1),
    supabase.from('shopify_catalog').select('*', { count: 'exact', head: true }).eq('status', 'ACTIVE').eq('inventory', 0),
    supabase.from('seo_checklist').select('*', { count: 'exact', head: true }).eq('status', 'eksik').eq('impact', 'Yüksek'),
    // Not: status Türkçe karakterli ("Yayınlandı"/"İptal") — PostgREST in/not.in filtresi bunlarda
    // güvenilir eşleşmiyor, o yüzden durumlar çekilip JS'te sayılıyor (tablo küçük).
    supabase.from('blog_ideas').select('status'),
    supabase.from('social_accounts').select('platform,last_post_date,alert_days'),
    supabase.from('trendyol_opportunity').select('*', { count: 'exact', head: true }).like('opp_label', '🔥%'),
    supabase.from('reviews').select('*', { count: 'exact', head: true }).lte('rating', 2),
    supabase.from('gsc_keyword_opps').select('*', { count: 'exact', head: true }).lte('position', 10),
  ]);
  const staleSoc = (socAcc || []).filter((s) => s.last_post_date &&
    (Date.now() - new Date(s.last_post_date).getTime()) / 86400000 > (s.alert_days || 7) * 3);
  const hbPasif = (hbSum?.listings_out_of_stock || 0) + (hbSum?.listings_passive || 0) + (hbSum?.listings_locked || 0);
  const blogIdeas = (blogRows || []).filter((b) => b.status !== 'Yayınlandı' && b.status !== 'İptal').length;

  const st = (i) => i.status || (i.done ? 'Tamamlandı' : 'Yapılacak');
  const mine = (i) => kisi == null || !(i.assignee_ids || []).length || i.assignee_ids.includes(kisi);
  const openItems = (items || []).filter((i) => (st(i) === 'Yapılacak' || st(i) === 'Devam ediyor') && mine(i));
  const doneItems = (items || []).filter((i) => (st(i) === 'Tamamlandı' || st(i) === 'İptal' || st(i) === 'Silindi') && mine(i));
  const tamamCount = (items || []).filter((i) => st(i) === 'Tamamlandı').length;
  const aiColor = { critical: '#dc2626', warning: '#d97706', info: '#0891b2' };
  const chipS = (on) => ({ padding: '4px 11px', borderRadius: 16, border: `1px solid ${on ? '#2563eb' : '#e7e5e4'}`, background: on ? '#2563eb' : '#fff', color: on ? '#fff' : '#57534e', fontSize: 12.5, textDecoration: 'none' });

  // düşük dönüşüm (favori & görüntülenme raporundan)
  const lowConv = (viewRows || []).filter((p) => p.ty_views >= 500 && p.ty_conversion_rate != null && p.ty_conversion_rate < 1.5);
  // veri tazeliği (manuel yüklenen raporlar — 1 hafta eşik)
  const daysSince = (d) => (d ? Math.floor((Date.now() - new Date(d).getTime()) / 86400000) : null);
  const reportDate = (viewRows || []).map((p) => p.ty_report_synced_at).filter(Boolean).sort().pop();
  const sources = [
    { ad: 'Favori & Görüntülenme', d: reportDate, link: '/favori-rapor', esik: 7 },
    { ad: 'Satış raporu', d: srRow?.ty_sales_report_at, link: '/favori-rapor', esik: 7 },
    { ad: 'Kampanya & İndirim', d: promoRow?.captured_at, link: '/favori-rapor', esik: 7 },
    { ad: 'Satıcı puanı', d: smRow?.captured_at, link: null, esik: 7 },
  ].map((s) => ({ ...s, gun: daysSince(s.d), stale: s.d && daysSince(s.d) >= s.esik }));
  const anyStale = sources.some((s) => s.stale);

  // sev: 1 = acil (para/puan kaybı), 2 = önemli, 3 = fırsat
  const modActs = [
    tySum?.orders_created > 0 && { sev: 1, t: `${tySum.orders_created} Trendyol siparişi PAKETLENECEK`, d: 'Kargoya verilmeyi bekliyor — gecikme satıcı puanını düşürür.', link: '/trendyol-genel' },
    hbSum?.orders_open > 0 && { sev: 1, t: `${hbSum.orders_open} Hepsiburada siparişi paketlenecek`, d: 'Açık sipariş bekliyor — geç kargo teslimat puanını düşürür.', link: '/hepsiburada' },
    qWait > 0 && { sev: 1, t: `${qWait} müşteri sorusu yanıt bekliyor`, d: '9 saat içinde yanıt satıcı puanını ve buybox şansını artırır.', link: '/sorular' },
    (bbLost || []).length > 0 && { sev: 1, t: `${bbLost.length} üründe Trendyol buybox rakipte`, d: 'Satış rakibe gidiyor — fiyat/ihlal bildirimi değerlendir.', link: '/buybox' },
    hbBbLost > 0 && { sev: 1, t: `${hbBbLost} üründe Hepsiburada buybox rakipte`, d: 'HB’de kutuyu kaybettiğin ürünler — rakip fiyatını karşılaştır.', link: '/hepsiburada/buybox' },
    hbPasif > 0 && { sev: 2, t: `Hepsiburada: ${hbPasif} ilan satışta değil`, d: 'Stoksuz / pasif / kilitli ilanlar satış üretmiyor — düzeltilmeli.', link: '/hepsiburada/urunler' },
    shopOos > 0 && { sev: 2, t: `Web sitesinde ${shopOos} aktif ürün stoksuz`, d: 'Satışta görünüyor ama alınamıyor — stok gir ya da gizle.', link: '/fiyatlandirma' },
    seoEksik > 0 && { sev: 2, t: `${seoEksik} yüksek etkili SEO eksiği`, d: 'Örn. Product schema — zengin sonuç kaybı yaşanıyor.', link: '/seo-checklist' },
    staleSoc.length > 0 && { sev: 2, t: `${staleSoc.map((s) => s.platform).join(', ')} uzun süredir sessiz`, d: 'Paylaşım takvimi aksamış görünüyor.', link: '/sosyal' },
    oppFire > 0 && { sev: 3, t: `${oppFire} gizli Trendyol fırsatı`, d: 'Talep + uygun fiyat var ama görünmüyorsun — reklam/başlık hamlesi.', link: '/trendyol-firsat' },
    kelimeYakin > 0 && { sev: 3, t: `${kelimeYakin} kelimede ilk 3'e yakınsın`, d: 'Google’da zaten ilk sayfadasın — küçük iyileştirme büyük trafik getirir.', link: '/kelime' },
    blogIdeas > 0 && { sev: 3, t: `${blogIdeas} blog önerisi hazır`, d: 'Tek tıkla yazıya dönüştürülebilir.', link: '/blog' },
    negRev > 0 && { sev: 3, t: `${negRev} düşük yıldızlı yorum`, d: 'Tema analizi ve cevap taslakları hazır.', link: '/yorum-analizi' },
  ].filter(Boolean).sort((a, b) => a.sev - b.sev);
  const sevStyle = { 1: ['#dc2626', '#fef2f2', '#fecaca'], 2: ['#d97706', '#fffbeb', '#fde68a'], 3: ['#0891b2', '#ecfeff', '#a5f3fc'] };

  // Satış saatleri — hb_order_items (saat damgası olan tek kanal). Damgalar İstanbul yerel saati.
  const sh = shRaw || {};
  const shMap = Object.fromEntries((sh.hours || []).map((h) => [h.hour, h]));
  const hourArr = Array.from({ length: 24 }, (_, h) => ({ hour: h, orders: shMap[h]?.orders || 0, qty: shMap[h]?.qty || 0, revenue: shMap[h]?.revenue || 0 }));
  const maxQty = Math.max(1, ...hourArr.map((h) => h.qty));
  const totalQty = sh.total_qty || 0;
  const topHours = [...hourArr].filter((h) => h.qty > 0).sort((a, b) => b.qty - a.qty).slice(0, 3).map((h) => h.hour);
  const bands = [
    { ad: 'Gece', from: 0, to: 6 }, { ad: 'Sabah', from: 6, to: 12 },
    { ad: 'Öğle–ikindi', from: 12, to: 18 }, { ad: 'Akşam', from: 18, to: 24 },
  ].map((b) => ({ ...b, qty: hourArr.filter((h) => h.hour >= b.from && h.hour < b.to).reduce((s, h) => s + h.qty, 0) }));
  const topBand = [...bands].sort((a, b) => b.qty - a.qty)[0];
  const hh = (h) => String(h).padStart(2, '0');
  const shRange = sh.first_at && sh.last_at
    ? `${new Date(sh.first_at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })} – ${new Date(sh.last_at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}`
    : '';

  const criticals = openItems.filter((i) => i.severity === 'critical')
    .sort((a, b) => (a.manual === b.manual
      ? new Date(b.updated_at || 0) - new Date(a.updated_at || 0)   // yeni güncellenen önce
      : a.manual ? 1 : -1));                                        // otomatik veri sinyalleri önce
  const urgent = criticals.slice(0, 6);
  const urgentMore = criticals.length - urgent.length;

  return (
    <>
      <h1 className="h1">Genel Bakış / Görev Dağılımı</h1>

      {urgent.length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <p style={{ margin: '0 0 8px', fontSize: 12.5, fontWeight: 700, letterSpacing: 0.4, color: '#dc2626' }}>⚡ İŞLEM GEREKTİRENLER</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10 }}>
            {urgent.map((a) => (
              <a key={a.id} href={SECTION_ROUTE[a.section] || '#isler'}
                style={{ display: 'block', textDecoration: 'none', background: '#fef2f2', border: '1px solid #fecaca', borderLeft: '4px solid #dc2626', borderRadius: 10, padding: '10px 12px' }}>
                <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: '#1c1917' }}>{a.title}</p>
                <p style={{ margin: '3px 0 0', fontSize: 11.5, color: '#dc2626', fontWeight: 600 }}>{a.section} →</p>
                {a.detail && <p style={{ margin: '4px 0 0', fontSize: 12, color: '#78716c', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{a.detail}</p>}
              </a>
            ))}
          </div>
          {urgentMore > 0 && <p className="sub" style={{ margin: '6px 0 0' }}><a href="#isler" style={{ color: '#dc2626' }}>+{urgentMore} kritik iş daha — listeye git →</a></p>}
        </div>
      )}

      {modActs.length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <p style={{ margin: '0 0 8px', fontSize: 12.5, fontWeight: 700, letterSpacing: 0.4, color: '#57534e' }}>🧭 MODÜL AKSİYONLARI — alt menülerdeki güncel sinyaller</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10 }}>
            {modActs.map((a, i) => {
              const [c, bg, bd] = sevStyle[a.sev];
              return (
                <a key={i} href={a.link}
                  style={{ display: 'block', textDecoration: 'none', background: bg, border: `1px solid ${bd}`, borderLeft: `4px solid ${c}`, borderRadius: 10, padding: '10px 12px' }}>
                  <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: '#1c1917' }}>{a.t}</p>
                  <p style={{ margin: '4px 0 0', fontSize: 12, color: '#78716c' }}>{a.d}</p>
                  <p style={{ margin: '4px 0 0', fontSize: 11.5, color: c, fontWeight: 600 }}>sayfaya git →</p>
                </a>
              );
            })}
          </div>
        </div>
      )}

      <div className="metrics">
        <a className="mc" href="#zirve" style={{ textDecoration: 'none', color: 'inherit' }}><p className="l">Ürün →</p><p className="v">{urun ?? '—'}</p></a>
        <a className="mc" href="#isler" style={{ textDecoration: 'none', color: 'inherit' }}><p className="l">Açık öncelikli iş →</p><p className="v" style={{ color: openItems.length ? '#dc2626' : '#16a34a' }}>{openItems.length}</p></a>
        <a className="mc" href="#baslik" style={{ textDecoration: 'none', color: 'inherit' }}><p className="l">Kelime fırsatı →</p><p className="v">{kelime ?? '—'}</p></a>
        <a className="mc" href="#kapanan" style={{ textDecoration: 'none', color: 'inherit' }}><p className="l">Tamamlanan →</p><p className="v" style={{ color: '#16a34a' }}>{tamamCount}</p></a>
      </div>

      <div id="isler" style={{ scrollMarginTop: 16 }}>
        <Collapsible icon="📋" title="Öncelikli işler ve durum" accent="#2563eb" defaultOpen
          summary="Her işin durumunu seç — anında kaydedilir"
          badge={`${openItems.length} açık`} badgeBg={openItems.length ? '#fef2f2' : '#f0fdf4'} badgeFg={openItems.length ? '#dc2626' : '#16a34a'}>
          {(members || []).length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10, alignItems: 'center' }}>
              <span style={{ fontSize: 11.5, color: '#a8a29e' }}>Kişi:</span>
              <a href="/#isler" style={chipS(kisi == null)}>Herkes</a>
              {members.map((m) => <a key={m.id} href={`/?kisi=${m.id}#isler`} style={chipS(kisi === m.id)}>{(m.name || '').split(' ')[0]}</a>)}
            </div>
          )}
          <form action={addActionItem} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12, padding: '9px', background: '#f9fafb', border: '1px solid #f0f0ef', borderRadius: 9 }}>
            <input name="title" placeholder="+ Yeni iş başlığı" required style={{ padding: '6px 9px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13, flex: '1 1 200px' }} />
            <input name="section" placeholder="Bölüm (ops.)" style={{ padding: '6px 9px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13, width: 130 }} />
            <select name="severity" defaultValue="info" style={{ padding: '6px 8px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 12.5 }}>
              <option value="info">Bilgi</option><option value="warning">Orta</option><option value="critical">Kritik</option>
            </select>
            <MultiPicker members={members || []} name="assignee_ids" />
            <input name="detail" placeholder="Açıklama (opsiyonel)" style={{ padding: '6px 9px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13, flex: '1 1 100%' }} />
            <SaveButton style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>+ İş ekle</SaveButton>
          </form>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 2 }}>
            <span style={{ fontSize: 11.5, fontWeight: 600, color: '#a8a29e', minWidth: 108, textAlign: 'right' }}>Sorumlu</span>
            <span style={{ fontSize: 11.5, fontWeight: 600, color: '#a8a29e', minWidth: 116, textAlign: 'right' }}>Durum</span>
          </div>
          {openItems.map((a) => (
            <div key={a.id} className="task-row" style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '9px 0', borderBottom: '1px solid #f5f5f4' }}>
              <span className="dot" style={{ background: aiColor[a.severity] || '#0891b2', marginTop: 5 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>{a.title} {SECTION_ROUTE[a.section]
                  ? <a href={SECTION_ROUTE[a.section]} style={{ fontSize: 11, color: '#2563eb', fontWeight: 400 }}>· {a.section} →</a>
                  : <span style={{ fontSize: 11, color: '#a8a29e', fontWeight: 400 }}>· {a.section}</span>}{a.manual && <span style={{ marginLeft: 6, fontSize: 10, fontWeight: 700, color: '#7c3aed', background: '#f3e8ff', borderRadius: 5, padding: '1px 6px' }}>Manuel</span>}</p>
                {a.detail && <p style={{ margin: '2px 0 0', fontSize: 13, color: '#57534e' }}>{a.detail}</p>}
              </div>
              <div className="task-ctrl" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center' }}>
                <AssigneeMulti id={a.id} selected={a.assignee_ids} members={members || []} />
                <StatusSelect id={a.id} status={st(a)} />
                <form action={deleteActionItem} style={{ display: 'inline' }}>
                  <input type="hidden" name="id" value={a.id} />
                  <button type="submit" title="Sil (Kapanan işlere taşınır)" style={{ border: 'none', background: 'none', color: '#d1cfcb', fontSize: 13, cursor: 'pointer' }}>🗑</button>
                </form>
              </div>
            </div>
          ))}
          {doneItems.length > 0 && <p id="kapanan" className="sub" style={{ margin: '12px 0 4px', fontWeight: 600, color: '#78716c', scrollMarginTop: 16 }}>Kapanan işler ({doneItems.length})</p>}
          {doneItems.map((a) => (
            <div key={a.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '6px 0', opacity: 0.7 }}>
              <span style={{ color: st(a) === 'Tamamlandı' ? '#16a34a' : '#a8a29e', fontSize: 13 }}>{st(a) === 'Silindi' ? '🗑' : st(a) === 'İptal' ? '✕' : '✓'}</span>
              <span style={{ flex: 1, fontSize: 13, color: '#a8a29e', textDecoration: 'line-through' }}>{a.title} <span style={{ fontSize: 11 }}>· {a.section}{(a.assignee_ids || []).map((mid) => memById[mid]).filter(Boolean).length ? ' · ' + (a.assignee_ids || []).map((mid) => memById[mid]).filter(Boolean).join(', ') : ''}</span></span>
              <StatusSelect id={a.id} status={st(a)} />
            </div>
          ))}
        </Collapsible>
      </div>

      {totalQty > 0 && (
        <Collapsible icon="🕐" title="Satış saatleri" accent="#7c3aed" defaultOpen
          summary="gün içinde satışın hangi saatlerde yoğunlaştığı"
          badge={topHours.length ? `zirve ${hh([...topHours].sort((a, b) => (shMap[b]?.qty || 0) - (shMap[a]?.qty || 0))[0])}:00` : ''} badgeBg="#f3e8ff" badgeFg="#7c3aed">
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 118, padding: '2px 0' }}>
            {hourArr.map((h) => {
              const on = topHours.includes(h.hour);
              const bh = h.qty ? Math.max(4, Math.round((h.qty / maxQty) * 104)) : 2;
              return (
                <div key={h.hour} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', minWidth: 0 }}
                  title={`${hh(h.hour)}:00 — ${h.qty} adet · ${h.orders} sipariş · ${tl(h.revenue)}`}>
                  <span style={{ fontSize: 9, fontWeight: 600, color: on ? '#7c3aed' : '#c4b5fd', lineHeight: 1, marginBottom: 2 }}>{h.qty || ''}</span>
                  <div style={{ width: '100%', maxWidth: 18, height: bh, borderRadius: '3px 3px 0 0', background: on ? '#7c3aed' : h.qty ? '#c4b5fd' : '#ececec' }} />
                </div>
              );
            })}
          </div>
          <div style={{ display: 'flex', gap: 3, marginTop: 2 }}>
            {hourArr.map((h) => (
              <div key={h.hour} style={{ flex: 1, textAlign: 'center', fontSize: 9, color: topHours.includes(h.hour) ? '#7c3aed' : '#a8a29e', minWidth: 0 }}>{h.hour % 2 === 0 ? hh(h.hour) : ''}</div>
            ))}
          </div>
          <p style={{ margin: '12px 0 0', fontSize: 13.5, color: '#1c1917' }}>
            En yoğun saatler: <b>{[...topHours].sort((a, b) => (shMap[b]?.qty || 0) - (shMap[a]?.qty || 0)).map((h) => `${hh(h)}:00`).join(', ')}</b>. En canlı dilim: <b>{topBand.ad}</b> (%{Math.round((topBand.qty / totalQty) * 100)}). Reklam, kampanya ve sosyal paylaşımları bu saatlere denk getir.
          </p>
          <p className="sub" style={{ margin: '6px 0 0', fontSize: 12 }}>Kaynak: Hepsiburada sipariş saatleri (şu an saat damgası olan tek kanal) · {totalQty} adet · {shRange} · saatler İstanbul saatidir. Trendyol saatlik verisi eklendiğinde birleşecek.</p>
        </Collapsible>
      )}

      <Collapsible icon="💡" title="Güncel değerlendirme (AI)" accent="#16a34a"
        summary="mineaderm'e özel öncelikli tavsiyeler" badge="7 tavsiye" badgeBg="#f0fdf4" badgeFg="#16a34a">
        <AutoAdvice initialBody={advice?.body} initialUpdatedAt={advice?.updated_at} bare />
      </Collapsible>

      {(bbLost?.length || 0) > 0 && (
        <Collapsible icon="⚠️" title="Buybox kaybı" accent="#dc2626"
          summary="satışı rakip satıcı alıyor — geri kazan" badge={`${bbLost.length} ürün`} badgeBg="#fef2f2" badgeFg="#dc2626">
          <p style={{ margin: 0, fontSize: 13.5, color: '#57534e' }}>{bbLost.length} üründe Trendyol buybox kaybedildi; "Sepete ekle" varsayılan olarak rakip satıcıya gidiyor. En etkili çözüm marka ihlal bildirimi.</p>
          <a href="/buybox" style={{ display: 'inline-block', marginTop: 8, color: '#dc2626', fontWeight: 600, fontSize: 13.5 }}>Buybox / Reseller sayfası →</a>
        </Collapsible>
      )}

      {lowConv.length > 0 && (
        <Collapsible icon="⚠️" title="Çok görüntülenip az satılıyor" accent="#d97706"
          summary="trafik var, satışa dönmüyor" badge={`${lowConv.length} ürün`} badgeBg="#fffbeb" badgeFg="#92400e">
          <p style={{ margin: 0, fontSize: 13.5, color: '#57534e' }}>{lowConv.length} üründe dönüşüm &lt;%1.5 — trafik var ama satışa dönmüyor. Genelde fiyat, görsel, başlık, yorum veya buybox sorunu.</p>
          <a href="/favori-rapor" style={{ display: 'inline-block', marginTop: 8, color: '#d97706', fontWeight: 600, fontSize: 13.5 }}>Favori & Görüntülenme →</a>
        </Collapsible>
      )}

      {sources.some((s) => s.d) && (
        <Collapsible icon={anyStale ? '🔄' : '✓'} title="Veri tazeliği" accent={anyStale ? '#d97706' : '#16a34a'}
          summary={anyStale ? 'bazı raporlar eskidi — yenile' : 'tüm raporlar güncel'}
          badge={anyStale ? 'yenile' : 'güncel'} badgeBg={anyStale ? '#fef2f2' : '#f0fdf4'} badgeFg={anyStale ? '#dc2626' : '#16a34a'}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {sources.filter((s) => s.d).map((s) => (
              <span key={s.ad} style={{ fontSize: 12.5, padding: '2px 9px', borderRadius: 7, background: s.stale ? '#fef2f2' : '#fafaf9', color: s.stale ? '#dc2626' : '#57534e', border: '1px solid', borderColor: s.stale ? '#fecaca' : '#e7e5e4' }}>
                {s.ad}: {s.gun === 0 ? 'bugün' : `${s.gun} gün önce`}{s.stale ? ' · yenile' : ''}{s.link && s.stale ? <a href={s.link} style={{ color: '#2563eb', marginLeft: 4 }}>↑</a> : ''}
              </span>
            ))}
          </div>
          <p className="sub" style={{ margin: '8px 0 0' }}>Bu raporlar Trendyol API'de yok, elle yükleniyor. Haftada bir güncellemende fayda var.</p>
        </Collapsible>
      )}

      <Collapsible id="zirve" icon="🔥" title={`Bu ay zirvede · ${buAy}`} accent="#16a34a"
        summary="talebi şu an en yüksek ürünler" badge={`${zirve?.length || 0} ürün`}>
        {(!zirve || zirve.length === 0)
          ? <p className="sub" style={{ margin: 0 }}>Bu ay zirveye giren ürün yok.</p>
          : (zirve || []).map((p) => (
            <div className="row" key={p.id}>
              <span className="dot" style={{ background: '#16a34a' }} />
              <a href={`/urunler/${p.id}`} className="title" style={{ flex: 1, color: '#2563eb' }}>{p.title}</a>
              <span style={{ fontSize: 13, color: '#78716c' }}>{tl(p.sales_revenue_30d)}</span>
            </div>
          ))}
      </Collapsible>

      <a id="baslik" href="/oneriler" className="card" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', background: '#eff6ff', borderColor: '#bfdbfe', padding: '13px 16px', scrollMarginTop: 16 }}>
        <span style={{ fontSize: 15 }}>📝</span>
        <span style={{ fontWeight: 600, fontSize: 14, color: '#1d4ed8' }}>Başlık önerileri</span>
        <span style={{ fontSize: 12.5, color: '#60a5fa', flex: 1 }}>80 ürün için başlık iyileştirme — onayınla uygulanır</span>
        <span style={{ color: '#2563eb', fontSize: 13 }}>→</span>
      </a>
    </>
  );
}
