import { createClient } from '../../lib/supabase/server';

export const dynamic = 'force-dynamic';

const DOT = { ok: '#16a34a', wait: '#d97706', off: '#a8a29e' };
const LABEL = { ok: 'Bağlı', wait: 'Beklemede', off: 'Bağlı değil' };

function Row({ name, desc, status, extra }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 0', borderTop: '1px solid #f5f5f4' }}>
      <span style={{ width: 9, height: 9, borderRadius: '50%', background: DOT[status], flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>{name}</p>
        <p style={{ margin: '1px 0 0', fontSize: 12.5, color: '#a8a29e' }}>{desc}{extra ? ` · ${extra}` : ''}</p>
      </div>
      <span className="chip" style={{ background: status === 'ok' ? '#f0fdf4' : status === 'wait' ? '#fffbeb' : '#f5f5f4', color: DOT[status] }}>{LABEL[status]}</span>
    </div>
  );
}

export default async function Baglantilar() {
  const supabase = createClient();
  const [prods, shop, gsc, advice, jrev, social, fav, ga] = await Promise.all([
    supabase.from('products').select('*', { count: 'exact', head: true }),
    supabase.from('shopify_summary').select('total').limit(1).maybeSingle(),
    supabase.from('gsc_overview').select('clicks').maybeSingle(),
    supabase.from('auto_advice').select('updated_at').limit(1).maybeSingle(),
    supabase.from('reviews').select('*', { count: 'exact', head: true }).eq('source', 'web'),
    supabase.from('social_accounts').select('platform,followers,last_post_date,updated_at').order('rank', { ascending: true }),
    supabase.from('products').select('ty_favorite_count').not('ty_favorite_count', 'is', null).limit(1),
    supabase.from('ga_channels').select('*', { count: 'exact', head: true }),
  ]);
  // Tazelik sinyalleri: "veri var" yetmez, en son ne zaman aktığına bakılır.
  // (Apify aylarca 401 verirken satır yeşil görünüyordu.)
  const [{ data: serpSon }] = await Promise.all([
    supabase.from('serp_positions').select('created_at').order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ]);

  const has = (v) => (v ? 'ok' : 'off');
  const gun = (ts) => (ts ? Math.floor((Date.now() - new Date(ts).getTime()) / 86400000) : null);
  const tarih = (ts) => new Date(ts).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
  // esik gün içinde güncellendiyse yeşil, daha eskiyse turuncu (bayat), hiç yoksa gri
  const tazelik = (ts, esik) => (ts == null ? 'off' : gun(ts) <= esik ? 'ok' : 'wait');
  const sonGuncelleme = (ts) => (ts ? `son güncelleme ${gun(ts) === 0 ? 'bugün' : tarih(ts)}` : null);

  const social_list = social.data || [];
  const socIcon = { instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook', x: 'X (Twitter)', twitter: 'X (Twitter)', youtube: 'YouTube', pinterest: 'Pinterest' };
  const socStatus = (s) => {
    const p = (s.platform || '').toLowerCase();
    if (p.includes('pinterest')) return 'wait';
    if (!s.followers) return 'off';
    return gun(s.updated_at) != null && gun(s.updated_at) > 3 ? 'wait' : 'ok';
  };
  // Apify sağlığı: X + LinkedIn verisini Apify çeker; en son ne zaman tazelendi?
  const apifySon = social_list
    .filter((s) => /^(x|twitter|linkedin)$/i.test(s.platform || ''))
    .map((s) => s.updated_at).filter(Boolean).sort().pop() || null;

  return (
    <>
      <h1 className="h1">Bağlantılar</h1>
      <p className="sub" style={{ marginBottom: 16 }}>API ve veri kaynaklarının bağlantı durumu. Yeşil = bağlı ve veri güncel akıyor, turuncu = beklemede ya da veri bayatladı (bağlantı bozulmuş olabilir), gri = bağlı değil.</p>

      <div className="card">
        <h2>Pazaryeri & E-ticaret</h2>
        <Row name="Trendyol Marketplace API" desc="ürün, sipariş, satış, buybox, komisyon (salt-okunur)" status={has(prods.count)} extra={prods.count ? `${prods.count} ürün` : null} />
        <Row name="Shopify" desc="web mağaza satışları (mineaderm.com)" status={has(shop.data)} extra={shop.data ? 'mağaza bağlı' : null} />
      </div>

      <div className="card">
        <h2>Veri & Analiz</h2>
        <Row name="Anthropic (Claude AI)" desc="tavsiye motoru, yorum/içerik analizi" status={has(advice.data)} />
        <Row name="Apify (web scraping)" desc="X + LinkedIn takibi, Trendyol yorum/favori taraması"
          status={tazelik(apifySon, 3)}
          extra={apifySon && gun(apifySon) > 3 ? `veri akmıyor — ${sonGuncelleme(apifySon)} (anahtar geçersiz olabilir)` : sonGuncelleme(apifySon)} />
        <Row name="DataForSEO" desc="mevsimsellik (Google Trends) + Google rakip, soru ve sıralama · haftalık"
          status={tazelik(serpSon?.created_at, 10)} extra={sonGuncelleme(serpSon?.created_at)} />
        <Row name="Google Analytics 4" desc="kanal geliri, trafik, dönüşüm (mineaderm.com)" status={has(ga.count)} extra={ga.count ? `${ga.count} kanal` : null} />
        <Row name="Microsoft Clarity" desc="ısı haritası, oturum kaydı, davranış" status="ok" />
        <Row name="Google Search Console" desc="organik tıklama, pozisyon" status={has(gsc.data)} />
        <Row name="Google Merchant Center" desc="ürün besleme / alışveriş reklamı" status="ok" />
        <Row name="Judge.me" desc="Shopify ürün yorumları" status={has(jrev.count)} extra={jrev.count ? `${jrev.count} yorum` : null} />
      </div>

      <div className="card">
        <h2>Sosyal Medya</h2>
        {social_list.length === 0 && <p className="sub" style={{ paddingTop: 8 }}>Sosyal hesap verisi yok.</p>}
        {social_list.map((s) => (
          <Row key={s.platform} name={socIcon[(s.platform || '').toLowerCase()] || s.platform}
            desc={s.followers || 'takipçi verisi yok'}
            status={socStatus(s)}
            extra={s.last_post_date ? `son paylaşım ${s.last_post_date}` : null} />
        ))}
      </div>

      <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
        <p style={{ margin: 0, fontSize: 13.5, color: '#92400e' }}>
          <b>⚠ Pinterest:</b> uygulama "trial" (deneme) modunda — gizli anahtar/token henüz kullanılamıyor. Üretim verisi için Pinterest geliştirici panelinden <b>Standard (üretim) erişim başvurusu</b> gerekiyor; onaylanana kadar Pinterest verisi gelmez. Düşük öncelikli kanal, panel onsuz tam çalışır.
        </p>
      </div>
    </>
  );
}
