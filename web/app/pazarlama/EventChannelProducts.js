'use client';
import { useState } from 'react';

const CH = [
  { k: 'trendyol', ad: 'Trendyol' },
  { k: 'web', ad: 'Shopify' },
  { k: 'hepsiburada', ad: 'Hepsiburada' },
  { k: 'genel', ad: 'Hepsi (tüm kanallar)' },
];
const inS = { padding: '7px 9px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13 };
const lbl = { display: 'block', fontSize: 11, color: '#a8a29e', marginBottom: 2 };

// Olay giriş/düzenlemede ölçüm kanalı + kanala bağlı ürün listesi.
// Ürün seçilirse Önce/Sonra/Değişim o kanalda YALNIZ o ürünlerin satışından hesaplanır.
// "Genel" tek bir katalog olmadığı için ürün seçimi kapalıdır (Shopify+Hepsiburada toplamı ölçülür).
export default function EventChannelProducts({ catalogs = {}, defaultChannel = 'trendyol', defaultProducts = [] }) {
  const [ch, setCh] = useState(defaultChannel || 'trendyol');
  const list = ch === 'genel' ? [] : (catalogs[ch] || []);
  const kanalAd = { trendyol: 'Trendyol', web: 'Shopify', hepsiburada: 'Hepsiburada' }[ch] || '';

  return (
    <>
      <label>
        <span style={lbl}>Ölçüm kanalı — Önce/Sonra/Değişim bu kanalın satışından hesaplanır</span>
        <select name="channel" value={ch} onChange={(e) => setCh(e.target.value)}
          style={{ ...inS, width: '100%', boxSizing: 'border-box' }}>
          {CH.map((c) => <option key={c.k} value={c.k}>{c.ad}</option>)}
        </select>
      </label>
      {ch === 'genel' ? (
        <p style={{ margin: '2px 0 0', fontSize: 11.5, color: '#a8a29e' }}>
          Hepsi’de ürün seçimi yok — Trendyol + Shopify (web) + Hepsiburada toplamı ölçülür.
        </p>
      ) : list.length > 0 ? (
        <label>
          <span style={lbl}>
            {kanalAd} ürünleri (opsiyonel · Ctrl/⌘ ile çoklu) — seçersen Önce/Sonra bu ürünlerin {kanalAd} satışından hesaplanır
          </span>
          <select name="products" multiple size={5} defaultValue={defaultProducts}
            style={{ ...inS, width: '100%', boxSizing: 'border-box' }}>
            {list.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </label>
      ) : (
        <p style={{ margin: '2px 0 0', fontSize: 11.5, color: '#a8a29e' }}>Bu kanalda ürün listesi yok — kanal toplamı ölçülür.</p>
      )}
    </>
  );
}
