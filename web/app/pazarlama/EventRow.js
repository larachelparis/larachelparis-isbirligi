'use client';
import { useState } from 'react';
import { updateEvent, deleteEvent } from './actions';
import EventChannelProducts from './EventChannelProducts';

const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const dlabel = (d) => { const t = new Date(d); return `${t.getDate()} ${AY[t.getMonth()]}`; };
const EVC = {
  google_ads: '#2563eb', influencer: '#db2777', social: '#d97706',
  meta: '#0866ff', discount: '#16a34a', launch: '#7c3aed', other: '#78716c',
};
const TIPLER = [
  ['influencer', 'Influencer'], ['social', 'Sosyal medya postu'], ['google_ads', 'Google Ads'],
  ['meta', 'Meta (Instagram/Facebook)'], ['discount', 'İndirim/kampanya'],
  ['launch', 'Ürün lansmanı'], ['other', 'Diğer'],
];
const inS = { padding: '7px 9px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13 };
const lbl = { display: 'block', fontSize: 11, color: '#a8a29e', marginBottom: 2 };

const CH_ETIKET = { trendyol: 'Trendyol', web: 'Shopify', hepsiburada: 'Hepsiburada', genel: 'Hepsi' };
const CH_RENK = { trendyol: ['#f97316', '#fff7ed'], web: ['#2563eb', '#eff6ff'], hepsiburada: ['#ff6000', '#fff7ed'], genel: ['#57534e', '#f5f5f4'] };

export default function EventRow({ e, n, catalogs = {} }) {
  const [duzenle, setDuzenle] = useState(false);
  const ch = e.channel || 'trendyol';
  // Ayraç "|" — ürün adlarının içinde virgül olabiliyor
  const secili = (e.products || '').split('|').map((s) => s.trim()).filter(Boolean);

  if (duzenle) {
    return (
      <div className="row" style={{ display: 'block', background: '#f8f7ff', borderRadius: 8, padding: 12 }}>
        <form action={updateEvent} onSubmit={() => setTimeout(() => setDuzenle(false), 50)}
          style={{ display: 'grid', gap: 8 }}>
          <input type="hidden" name="id" value={e.id} />
          <p style={{ margin: 0, fontSize: 12.5, fontWeight: 600, color: '#4338ca' }}>✏️ {n}. olayı düzenle</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <label style={{ flex: 1, minWidth: 140 }}>
              <span style={lbl}>Başlangıç tarihi</span>
              <input type="date" name="date" defaultValue={e.start_date || ''} required
                style={{ ...inS, width: '100%', boxSizing: 'border-box' }} />
            </label>
            <label style={{ flex: 1, minWidth: 140 }}>
              <span style={lbl}>Bitiş tarihi (opsiyonel)</span>
              <input type="date" name="end_date" defaultValue={e.end_date || ''}
                style={{ ...inS, width: '100%', boxSizing: 'border-box' }} />
            </label>
            <label style={{ flex: 1, minWidth: 160 }}>
              <span style={lbl}>Tür</span>
              <select name="type" defaultValue={e.type || 'other'} style={{ ...inS, width: '100%', boxSizing: 'border-box' }}>
                {TIPLER.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </label>
          </div>
          <label>
            <span style={lbl}>Başlık</span>
            <input type="text" name="title" defaultValue={e.title || ''} required
              style={{ ...inS, width: '100%', boxSizing: 'border-box' }} />
          </label>
          <label>
            <span style={lbl}>Açıklama (opsiyonel)</span>
            <input type="text" name="description" defaultValue={e.description || ''}
              placeholder="Ne yapıldı, hangi ürünler dahil…" style={{ ...inS, width: '100%', boxSizing: 'border-box' }} />
          </label>
          <label>
            <span style={lbl}>Bağlantı (opsiyonel)</span>
            <input type="url" name="link" defaultValue={e.link || ''}
              style={{ ...inS, width: '100%', boxSizing: 'border-box' }} />
          </label>
          <EventChannelProducts catalogs={catalogs} defaultChannel={ch} defaultProducts={secili} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" style={{ padding: '6px 14px', borderRadius: 7, border: 'none', background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>Kaydet</button>
            <button type="button" onClick={() => setDuzenle(false)}
              style={{ padding: '6px 12px', borderRadius: 7, border: '1px solid #e7e5e4', background: '#fff', color: '#57534e', fontSize: 13, cursor: 'pointer' }}>Vazgeç</button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="row">
      <span title="Grafikteki numara" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: 20, height: 20, borderRadius: 10, background: '#b45309', color: '#fff', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>{n}</span>
      <span className="dot" style={{ background: EVC[e.type] || '#78716c' }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <p className="title">{e.title}</p>
        <p className="sub">
          {dlabel(e.start_date)}{e.end_date && e.end_date !== e.start_date ? ` – ${dlabel(e.end_date)}` : ''}
          {e.channel ? ` · ${e.channel}` : ''}{e.source === 'auto' ? ' · otomatik' : ''}
          {e.link ? ' · ' : ''}{e.link && <a href={e.link} style={{ color: '#2563eb' }}>bağlantı</a>}
        </p>
        {e.description && <p className="sub" style={{ marginTop: 2 }}>{e.description}</p>}
      </div>
      <span className="chip" title="Ölçüm kanalı" style={{ background: (CH_RENK[ch] || CH_RENK.genel)[1], color: (CH_RENK[ch] || CH_RENK.genel)[0] }}>
        {CH_ETIKET[ch] || 'Genel'}
      </span>
      <button type="button" onClick={() => setDuzenle(true)} title="Olayı düzenle"
        style={{ border: 'none', background: 'none', color: '#a8a29e', fontSize: 13, cursor: 'pointer', padding: '2px 4px' }}>✏️</button>
      <form action={deleteEvent} onSubmit={(ev) => { if (!confirm(`"${e.title}" olayını silmek istediğine emin misin?`)) ev.preventDefault(); }}>
        <input type="hidden" name="id" value={e.id} />
        <button type="submit" title="Olayı sil"
          style={{ border: 'none', background: 'none', color: '#d1cfcb', fontSize: 13, cursor: 'pointer', padding: '2px 4px' }}>🗑</button>
      </form>
    </div>
  );
}
