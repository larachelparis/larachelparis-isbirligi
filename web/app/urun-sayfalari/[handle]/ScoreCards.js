'use client';
import { useState } from 'react';

const skorRenk = (s) => (s >= 70 ? '#16a34a' : s >= 50 ? '#d97706' : '#dc2626');
const ONEM = { yuksek: ['Yüksek', '#dc2626', '#fef2f2'], orta: ['Orta', '#d97706', '#fffbeb'], dusuk: ['Düşük', '#78716c', '#f5f5f4'] };
const KAT_ADI = { baslik: 'Başlık', icerik: 'İçerik & Copy', gorseller: 'Görseller', guven: 'Güven Sinyalleri', donusum: 'Dönüşüm Öğeleri', seo: 'SEO' };
const KAT_SIRA = ['baslik', 'icerik', 'gorseller', 'guven', 'donusum', 'seo'];

export default function ScoreCards({ score, scores, sorunlar, guclu }) {
  const [sel, setSel] = useState(null);

  const kats = KAT_SIRA.filter((k) => k in (scores || {}));
  const ilgili = sel ? (sorunlar || []).filter((s) => s.kategori === sel) : [];

  return (
    <>
      <div className="metrics">
        <div className="mc"><p className="l">Genel skor</p><p className="v" style={{ color: skorRenk(score || 0) }}>{score}</p></div>
        {kats.map((k) => {
          const v = scores[k];
          const secili = sel === k;
          const n = (sorunlar || []).filter((s) => s.kategori === k).length;
          return (
            <div
              key={k}
              className="mc"
              onClick={() => setSel(secili ? null : k)}
              style={{ cursor: 'pointer', outline: secili ? `2px solid ${skorRenk(v)}` : 'none' }}
              title="Skorun nedenini görmek için tıkla"
            >
              <p className="l">{KAT_ADI[k] || k}</p>
              <p className="v" style={{ color: skorRenk(v) }}>{v}</p>
              <p style={{ margin: 0, fontSize: 10.5, color: '#a8a29e' }}>{n ? `${n} bulgu — tıkla` : 'bulgu yok'}</p>
            </div>
          );
        })}
      </div>

      {sel && (
        <div className="card" style={{ borderLeft: `4px solid ${skorRenk(scores[sel])}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <h2 style={{ margin: 0 }}>{KAT_ADI[sel]} · {scores[sel]}/100</h2>
            <span onClick={() => setSel(null)} style={{ cursor: 'pointer', fontSize: 12.5, color: '#78716c' }}>kapat ✕</span>
          </div>
          <p className="sub" style={{ marginBottom: 8 }}>
            {scores[sel] >= 70
              ? 'Bu boyut iyi durumda; aşağıdaki maddeler daha da iyileştirmek için.'
              : 'Bu skoru düşüren maddeler:'}
          </p>
          {ilgili.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13.5, color: '#57534e' }}>
              Bu boyut için kayıtlı ayrı bir sorun maddesi yok — skor, sayfanın genel değerlendirmesinden geliyor
              (örn. kısmi eksikler tek başına madde olacak kadar kritik bulunmadı).
            </p>
          ) : (
            ilgili.map((s, k) => {
              const o = ONEM[s.onem] || ONEM.dusuk;
              return (
                <div key={k} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 0', borderBottom: '1px solid #f5f5f4' }}>
                  <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: o[2], color: o[1], whiteSpace: 'nowrap' }}>{o[0]}</span>
                  <div style={{ flex: 1 }}>
                    <p style={{ margin: 0, fontSize: 13.5, fontWeight: 500 }}>{s.sorun}</p>
                    {s.oneri && <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#0c4a6e', background: '#f0f9ff', border: '1px solid #e0f2fe', borderRadius: 7, padding: '6px 9px' }}>💡 {s.oneri}</p>}
                  </div>
                </div>
              );
            })
          )}
          {(guclu || []).length > 0 && ilgili.length === 0 && scores[sel] >= 70 && (
            <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#166534' }}>Güçlü yönler için aşağıdaki bölüme bak.</p>
          )}
        </div>
      )}
    </>
  );
}
