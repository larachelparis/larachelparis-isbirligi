import { createClient } from '../../lib/supabase/server';
import { num } from '../../lib/ui';
import Advice from './Advice';

export const dynamic = 'force-dynamic';

const V = {
  hero: { t: 'HERO', bg: '#f0fdf4', c: '#16a34a' },
  aday: { t: 'Aday', bg: '#fffbeb', c: '#d97706' },
  izle: { t: 'İzle', bg: '#f5f5f4', c: '#78716c' },
};

function Badge({ v }) {
  const s = V[v];
  if (!s) return <span style={{ fontSize: 11, color: '#a8a29e' }}>veri yok</span>;
  return <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: s.bg, color: s.c, whiteSpace: 'nowrap' }}>{s.t}</span>;
}

function ScoreBar({ score }) {
  if (score == null) return <span style={{ fontSize: 12, color: '#a8a29e' }}>—</span>;
  const color = score >= 70 ? '#16a34a' : score >= 55 ? '#d97706' : '#a8a29e';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <div style={{ width: 52, height: 5, borderRadius: 3, background: '#f5f5f4' }}>
        <div style={{ width: `${Math.min(100, score)}%`, height: 5, borderRadius: 3, background: color }} />
      </div>
      <b style={{ fontSize: 12.5, color }}>{Number(score).toFixed(0)}</b>
    </div>
  );
}

function HeroCard({ h, channel }) {
  const score = channel === 'ty' ? h.ty_hero_score : channel === 'hb' ? h.hb_hero_score : h.web_hero_score;
  const perf = channel === 'ty' ? h.ty_perf_score : channel === 'hb' ? h.hb_perf_score : h.web_perf_score;
  const strat = Math.round(Number(h.strategic_score) / 140 * 100);
  return (
    <div style={{ flex: 1, minWidth: 200, border: '1px solid #f5f5f4', borderRadius: 10, padding: '10px 12px', background: '#fafaf9' }}>
      <p style={{ margin: 0, fontSize: 13, fontWeight: 600 }}>{h.name}</p>
      <p style={{ margin: '4px 0 6px', fontSize: 21, fontWeight: 700, color: '#16a34a' }}>{Number(score).toFixed(0)}<span style={{ fontSize: 12, color: '#a8a29e', fontWeight: 400 }}> /100</span></p>
      <p style={{ margin: 0, fontSize: 11.5, color: '#78716c' }}>Stratejik {strat} · Performans {perf != null ? Number(perf).toFixed(0) : '—'}</p>
      {channel === 'ty' && <p style={{ margin: '2px 0 0', fontSize: 11.5, color: '#78716c' }}>{num(h.ty_units_30d)} satış/30g · ★{Number(h.ty_rating).toFixed(1)} · %{Number(h.ty_conversion).toFixed(1)} dönüşüm</p>}
      {channel === 'web' && <p style={{ margin: '2px 0 0', fontSize: 11.5, color: '#78716c' }}>{num(h.web_orders_365d)} sipariş/yıl</p>}
      {channel === 'hb' && (
        <p style={{ margin: '2px 0 0', fontSize: 11.5, color: '#78716c' }}>
          {num(h.hb_units)} satış · net {h.hb_net ? Math.round(h.hb_net).toLocaleString('tr-TR') + '₺' : '—'}
          {' · '}
          {h.hb_buybox_rank === 1
            ? <span style={{ color: '#16a34a' }}>buybox bizde</span>
            : h.hb_buybox_rank ? <span style={{ color: '#dc2626' }}>buybox rakipte ({h.hb_buybox_rank}.)</span>
            : '—'}
        </p>
      )}
    </div>
  );
}

export default async function HeroUrunler() {
  const supabase = createClient();
  const { data } = await supabase.from('hero_products').select('*');
  const { data: meta } = await supabase.from('app_meta').select('key,value').in('key', ['hero_advice', 'hero_advice_at']);
  const advice = meta?.find((m) => m.key === 'hero_advice')?.value;
  const adviceAt = meta?.find((m) => m.key === 'hero_advice_at')?.value;
  const rows = data || [];
  const tyRanked = rows.filter((h) => h.ty_hero_score != null).sort((a, b) => b.ty_hero_score - a.ty_hero_score);
  const webRanked = rows.filter((h) => h.web_hero_score != null).sort((a, b) => b.web_hero_score - a.web_hero_score);
  const hbRanked = rows.filter((h) => h.hb_hero_score != null).sort((a, b) => b.hb_hero_score - a.hb_hero_score);
  const tyHeroes = tyRanked.filter((h) => h.ty_verdict === 'hero');
  const webHeroes = webRanked.filter((h) => h.web_verdict === 'hero');
  const hbHeroes = hbRanked.filter((h) => h.hb_verdict === 'hero');
  // HB'de hero adayı ama buybox rakipte → satış rakibe gidiyor, önce kutuyu geri al
  const hbBuyboxRisk = hbRanked.filter((h) => h.hb_buybox_rank > 1).slice(0, 6);
  const updatedAt = rows.length ? rows.map((r) => r.updated_at).sort().at(-1) : null;
  const syncStr = updatedAt ? new Date(updatedAt).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : null;

  return (
    <>
      <h1 className="h1">Hero Ürünler</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        Stratejik puan (14 kriter) + canlı performans (Trendyol 30g satış/dönüşüm/yorum · web yıllık sipariş · Hepsiburada satış/net marj/buybox).
        Kanal başına en yüksek 3 skor "HERO", 60+ "Aday".{syncStr ? ` Son güncelleme: ${syncStr}.` : ''}
      </p>

      <Advice body={advice} at={adviceAt} />

      <div className="card">
        <h2>🏆 Trendyol hero ürünleri</h2>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {tyHeroes.map((h) => <HeroCard key={h.id} h={h} channel="ty" />)}
        </div>
      </div>

      <div className="card">
        <h2>🏆 Web sitesi hero ürünleri</h2>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {webHeroes.map((h) => <HeroCard key={h.id} h={h} channel="web" />)}
        </div>
        <p className="sub" style={{ margin: '8px 0 0' }}>Web skoru yalnızca Shopify çok-satanlar listesindeki ürünler için hesaplanır ({webRanked.length} ürün).</p>
      </div>

      <div className="card">
        <h2>🏆 Hepsiburada hero ürünleri</h2>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {hbHeroes.map((h) => <HeroCard key={h.id} h={h} channel="hb" />)}
        </div>
        <p className="sub" style={{ margin: '8px 0 0' }}>HB performansı: satış adedi %40 · ciro %20 · net marj %15 · <b>buybox sahipliği %15</b> · stok %10. HB'de yorum/puan verisi olmadığı için onların yerine buybox konuldu — kutu rakipteyse satış rakibe gider, o ürün HB'de hero olamaz.</p>
      </div>

      {hbBuyboxRisk.length > 0 && (
        <div className="card" style={{ background: '#fef2f2', borderColor: '#fecaca' }}>
          <h2 style={{ color: '#991b1b' }}>⚠️ HB'de buybox rakipte — hero potansiyeli boşa gidiyor</h2>
          <p className="sub" style={{ margin: '0 0 8px', color: '#991b1b' }}>Bu ürünlerin stratejik puanı yüksek ama Hepsiburada'da satın alma kutusu rakipte. Müşteri butona bastığında ürünü <b>onlardan</b> alıyor — biz listede görünsek de satış bize gelmiyor. Hero yapmak istiyorsan önce kutuyu geri almak lazım.</p>
          {hbBuyboxRisk.map((h) => (
            <div key={h.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '6px 0', borderTop: '1px solid #fee2e2', fontSize: 13 }}>
              <b style={{ flex: 1 }}>{h.name}</b>
              <span style={{ color: '#78716c' }}>HB skor {h.hb_hero_score}</span>
              <span style={{ color: '#dc2626', fontWeight: 600, whiteSpace: 'nowrap' }}>{h.hb_buybox_rank}. sıra{h.hb_seller_count ? ` / ${h.hb_seller_count} satıcı` : ''}</span>
            </div>
          ))}
          <p className="sub" style={{ margin: '8px 0 0' }}><a href="/hepsiburada/buybox" style={{ color: '#dc2626' }}>→ HB Buybox / Reseller analizine git</a></p>
        </div>
      )}

      <div className="card">
        <h2>Tüm ürünler · Trendyol sıralaması</h2>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 6px 4px 0' }}>#</th>
              <th style={{ fontWeight: 400 }}>Ürün</th>
              <th style={{ fontWeight: 400 }}>TY skor</th>
              <th style={{ fontWeight: 400 }}>Web skor</th>
              <th style={{ fontWeight: 400 }}>HB skor</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Stratejik</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Satış 30g</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>HB satış</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>HB buybox</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>★</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Arama hacmi</th>
              <th style={{ fontWeight: 400 }}>TY</th>
              <th style={{ fontWeight: 400 }}>Web</th>
              <th style={{ fontWeight: 400 }}>HB</th>
            </tr></thead>
            <tbody>
              {tyRanked.map((h, i) => (
                <tr key={h.id} style={{ borderTop: '1px solid #f5f5f4', background: h.ty_verdict === 'hero' ? '#f0fdf4' : 'transparent' }}>
                  <td style={{ padding: '7px 6px 7px 0', color: '#a8a29e' }}>{i + 1}</td>
                  <td style={{ maxWidth: 230 }}>
                    <p style={{ margin: 0, fontWeight: h.ty_verdict === 'hero' ? 600 : 400 }}>{h.name}</p>
                    <p style={{ margin: 0, fontSize: 11, color: '#a8a29e' }}>{h.keyword}</p>
                  </td>
                  <td><ScoreBar score={h.ty_hero_score} /></td>
                  <td><ScoreBar score={h.web_hero_score} /></td>
                  <td><ScoreBar score={h.hb_hero_score} /></td>
                  <td style={{ textAlign: 'right' }}>{h.strategic_score}</td>
                  <td style={{ textAlign: 'right' }}>{num(h.ty_units_30d)}</td>
                  <td style={{ textAlign: 'right' }}>{h.hb_units ? num(h.hb_units) : '—'}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {h.hb_buybox_rank === 1
                      ? <span style={{ color: '#16a34a' }}>✓</span>
                      : h.hb_buybox_rank ? <span style={{ color: '#dc2626' }}>✗ {h.hb_buybox_rank}.</span>
                      : <span style={{ color: '#d6d3d1' }}>—</span>}
                  </td>
                  <td style={{ textAlign: 'right' }}>{h.ty_rating ? Number(h.ty_rating).toFixed(1) : '—'}</td>
                  <td style={{ textAlign: 'right' }}>{h.keyword_volume ? num(h.keyword_volume) : '—'}</td>
                  <td><Badge v={h.ty_verdict} /></td>
                  <td><Badge v={h.web_verdict} /></td>
                  <td><Badge v={h.hb_verdict} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="sub" style={{ marginTop: 4 }}>
        Skor = 0.45 × stratejik (sheet, 14 kriter/140) + 0.55 × performans (ürünler arası yüzdelik sıra).
        TY performans: satış 30g %40 · dönüşüm %15 · yorum %15 · puan %10 · favori %10 · düşük iade %10.
        Stratejik puanlar backend/seed_hero_products.py ile güncellenir; metrikler günlük senkronla yenilenir.
      </p>
    </>
  );
}
