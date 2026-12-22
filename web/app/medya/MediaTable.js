'use client';
import { useState, useTransition, useEffect, useRef } from 'react';
import { saveMediaCell, saveMediaPriority, addMediaColumn, deleteMediaColumn } from '../actions';
import SaveButton from '../SaveButton';

const nInput = { width: 48, padding: '5px 4px', borderRadius: 6, border: '1px solid #e7e5e4', fontSize: 13, textAlign: 'center' };
const inS = { padding: '6px 9px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13 };
const thS = { textAlign: 'center', color: '#78716c', fontWeight: 600, fontSize: 11, padding: '7px 5px', borderBottom: '1px solid #e7e5e4' };
const tdC = { padding: '5px', textAlign: 'center' };

export default function MediaTable({ rows, columns }) {
  const videoCols = columns.filter((c) => c.grp === 'video');
  const imageCols = columns.filter((c) => c.grp === 'image');
  const [counts, setCounts] = useState(() => {
    const o = {};
    rows.forEach((r) => columns.forEach((c) => { o[`${r.id}:${c.id}`] = r.counts[c.id] || 0; }));
    return o;
  });
  const [pri, setPri] = useState(() => Object.fromEntries(rows.map((r) => [r.id, r.priority ?? ''])));
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [view, setView] = useState('all'); // all | video | image
  const [isPending, start] = useTransition();
  const [flash, setFlash] = useState(false);
  const wp = useRef(false);
  useEffect(() => {
    if (wp.current && !isPending) { setFlash(true); const t = setTimeout(() => setFlash(false), 1500); wp.current = isPending; return () => clearTimeout(t); }
    wp.current = isPending;
  }, [isPending]);

  const cell = (pid, cid) => counts[`${pid}:${cid}`] || 0;
  const videoTotal = (pid) => videoCols.reduce((s, c) => s + (cell(pid, c.id) || 0), 0);
  const imageTotal = (pid) => imageCols.reduce((s, c) => s + (cell(pid, c.id) || 0), 0);
  const setCell = (pid, cid, val) => setCounts((prev) => ({ ...prev, [`${pid}:${cid}`]: val }));
  const saveCell = (pid, cid) => { const fd = new FormData(); fd.set('product_id', pid); fd.set('column_id', cid); fd.set('count', String(Number(counts[`${pid}:${cid}`]) || 0)); start(() => saveMediaCell(fd)); };
  const savePri = (pid) => { const fd = new FormData(); fd.set('product_id', pid); fd.set('priority', pri[pid] === '' ? '' : String(pri[pid])); start(() => saveMediaPriority(fd)); };

  const noVid = rows.filter((r) => videoTotal(r.id) === 0).length;
  const noImg = rows.filter((r) => imageTotal(r.id) === 0).length;
  const showVideo = view !== 'image';
  const showImage = view !== 'video';
  const visibleCols = view === 'video' ? videoCols : view === 'image' ? imageCols : columns;
  const totalOf = view === 'image' ? imageTotal : videoTotal;
  const totalLabel = view === 'image' ? 'Görsel top.' : 'Video top.';

  const sorted = [...rows].sort((a, b) => {
    const pa = pri[a.id] === '' ? Infinity : Number(pri[a.id]);
    const pb = pri[b.id] === '' ? Infinity : Number(pri[b.id]);
    if (pa !== pb) return pa - pb;
    return (a.title || '').localeCompare(b.title || '', 'tr');
  });
  const ql = q.trim().toLocaleLowerCase('tr');
  const shown = sorted.filter((r) => {
    if (ql && !(r.title || '').toLocaleLowerCase('tr').includes(ql)) return false;
    if (filter === 'novid') return videoTotal(r.id) === 0;
    if (filter === 'noimg') return imageTotal(r.id) === 0;
    if (filter === 'priority') return pri[r.id] !== '' && Number(pri[r.id]) > 0;
    return true;
  });

  const btn = (active, onClick, label, key) => (
    <button key={key} onClick={onClick} style={{ padding: '5px 12px', borderRadius: 16, border: `1px solid ${active ? '#2563eb' : '#e7e5e4'}`, background: active ? '#2563eb' : '#fff', color: active ? '#fff' : '#57534e', fontSize: 12.5, cursor: 'pointer' }}>{label}</button>
  );
  const colHeader = (c, tint) => (
    <th key={c.id} style={{ ...thS, background: tint }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
        <span>{c.label}</span>
        <form action={deleteMediaColumn} onSubmit={(e) => { if (!confirm(`"${c.label}" sütunu ve tüm sayıları silinsin mi?`)) e.preventDefault(); }} style={{ display: 'inline' }}>
          <input type="hidden" name="id" value={c.id} />
          <button type="submit" title="Sütunu sil" style={{ border: 'none', background: 'none', color: '#cbc9c4', cursor: 'pointer', fontSize: 13, padding: 0, lineHeight: 1 }}>×</button>
        </form>
      </div>
    </th>
  );

  return (
    <>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Ürün ara…" style={{ ...inS, flex: '1 1 200px', maxWidth: 300 }} />
        <span style={{ fontSize: 12, color: '#a8a29e' }}>Göster:</span>
        {btn(view === 'all', () => setView('all'), 'Hepsi', 'v1')}
        {btn(view === 'video', () => setView('video'), '🎬 Video', 'v2')}
        {btn(view === 'image', () => setView('image'), '🖼️ Görsel', 'v3')}
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, color: '#a8a29e' }}>Durum:</span>
        {btn(filter === 'all', () => setFilter('all'), `Tümü (${rows.length})`, 'f1')}
        {btn(filter === 'novid', () => setFilter('novid'), `Videosuz (${noVid})`, 'f2')}
        {btn(filter === 'noimg', () => setFilter('noimg'), `Görselsiz (${noImg})`, 'f3')}
        {btn(filter === 'priority', () => setFilter('priority'), 'Öncelikliler', 'f4')}
        <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: isPending || flash ? 600 : 400, color: flash ? '#16a34a' : '#a8a29e' }}>{isPending ? 'Kaydediliyor…' : flash ? 'Kaydedildi ✓' : 'Sayı gir → otomatik kaydolur'}</span>
      </div>

      <div className="card" style={{ overflowX: 'auto', padding: 0 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 640 }}>
          <thead>
            <tr>
              <th style={{ ...thS, borderBottom: 'none' }}></th>
              <th style={{ ...thS, borderBottom: 'none' }}></th>
              {showVideo && videoCols.length > 0 && <th colSpan={videoCols.length} style={{ ...thS, background: '#eff6ff', color: '#1d4ed8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4 }}>🎬 Videolar</th>}
              {showImage && imageCols.length > 0 && <th colSpan={imageCols.length} style={{ ...thS, background: '#faf5ff', color: '#7c3aed', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4 }}>🖼️ Görseller</th>}
              <th style={{ ...thS, borderBottom: 'none' }}></th>
            </tr>
            <tr>
              <th style={{ ...thS, width: 60, textTransform: 'uppercase' }}>Öncelik</th>
              <th style={{ ...thS, textAlign: 'left', minWidth: 210, textTransform: 'uppercase' }}>Ürün</th>
              {visibleCols.map((c) => colHeader(c, c.grp === 'image' ? '#fbf7ff' : '#f5f9ff'))}
              <th style={{ ...thS, textTransform: 'uppercase' }}>{totalLabel}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const vt = videoTotal(r.id);
              const tv = totalOf(r.id);
              return (
                <tr key={r.id} style={{ background: vt === 0 ? '#fef2f2' : undefined, borderTop: '1px solid #f5f5f4' }}>
                  <td style={tdC}><input type="number" min="0" value={pri[r.id]} onChange={(e) => setPri((p) => ({ ...p, [r.id]: e.target.value }))} onBlur={() => savePri(r.id)} placeholder="—" style={{ ...nInput, width: 44 }} /></td>
                  <td style={{ padding: '7px 10px' }}>
                    <a href={`/urunler/${r.id}`} style={{ color: '#2563eb', fontWeight: 500 }}>{(r.title || '').split('/')[0].trim().slice(0, 46)}</a>
                    {vt === 0 && <span style={{ marginLeft: 6, fontSize: 10.5, color: '#dc2626', fontWeight: 600 }}>hiç video yok</span>}
                  </td>
                  {visibleCols.map((c) => (
                    <td key={c.id} style={tdC}>
                      <input type="number" min="0" value={cell(r.id, c.id)} onChange={(e) => setCell(r.id, c.id, e.target.value === '' ? 0 : Number(e.target.value))} onBlur={() => saveCell(r.id, c.id)}
                        style={{ ...nInput, borderColor: cell(r.id, c.id) > 0 ? (c.grp === 'image' ? '#ddd6fe' : '#bbf7d0') : '#e7e5e4' }} />
                    </td>
                  ))}
                  <td style={{ ...tdC, fontWeight: 700, color: tv === 0 ? '#dc2626' : '#16a34a' }}>{tv}</td>
                </tr>
              );
            })}
            {shown.length === 0 && <tr><td colSpan={visibleCols.length + 3} style={{ padding: 16, textAlign: 'center', color: '#a8a29e' }}>Eşleşen ürün yok.</td></tr>}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', gap: 16, marginTop: 12, flexWrap: 'wrap' }}>
        {[['video', '🎬 video'], ['image', '🖼️ görsel']].map(([g, l]) => (
          <form key={g} action={addMediaColumn} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input type="hidden" name="grp" value={g} />
            <input name="label" placeholder={`Yeni ${l} sütunu`} style={{ ...inS, width: 170 }} />
            <SaveButton saved="Eklendi ✓" style={{ padding: '7px 12px', borderRadius: 7, border: '1px solid #e7e5e4', background: '#fff', color: '#2563eb', fontSize: 12.5, cursor: 'pointer' }}>+ ekle</SaveButton>
          </form>
        ))}
      </div>
    </>
  );
}
