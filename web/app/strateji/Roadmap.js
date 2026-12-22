'use client';
import { useState, useEffect, useRef } from 'react';
import { catColor, STATUS_DOT, STATUS_LABEL } from '../../lib/planColors';
import { updatePlanItem, deletePlanItem } from '../actions';
import MultiPicker from '../MultiPicker';
import SaveButton from '../SaveButton';

const AYK = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const AYT = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const dim = (y, m) => new Date(y, m, 0).getDate();
const dlabel = (iso) => { if (!iso) return ''; const [, m, d] = iso.split('-').map(Number); return `${d} ${AYK[m - 1]}`; };
const rangeLabel = (it) => (it.start_date ? `${dlabel(it.start_date)}${it.end_date && it.end_date !== it.start_date ? ' – ' + dlabel(it.end_date) : ''}` : 'tarih yok');
const inS = { padding: '6px 8px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 12.5 };
const zBtn = { width: 26, height: 26, borderRadius: 6, border: '1px solid #e7e5e4', background: '#fff', color: '#57534e', fontSize: 15, cursor: 'pointer', lineHeight: 1 };
const ROW_H = 30;

function barPx(it, year, mw) {
  const track = 12 * mw;
  const [sy, sm, sd] = it.start_date.split('-').map(Number);
  const [ey, em, ed] = (it.end_date || it.start_date).split('-').map(Number);
  const startPos = sy < year ? 0 : ((sm - 1) + (sd - 1) / dim(sy, sm)) * mw;
  const endPos = ey > year ? track : ((em - 1) + ed / dim(ey, em)) * mw;
  const left = Math.max(0, startPos);
  return { left, width: Math.max(8, Math.min(track, endPos) - left) };
}

export default function Roadmap({ items, memById, year, showToday, todayFrac, members = [] }) {
  const [mw, setMw] = useState(120);
  const [detailId, setDetailId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [ready, setReady] = useState(false);
  const scrollRef = useRef(null);
  useEffect(() => {
    try { const a = localStorage.getItem('strateji_mw'); if (a) setMw(Number(a)); } catch {}
    setReady(true);
  }, []);

  const TRACK_W = 12 * mw;
  const namesOf = (it) => (it.assignee_ids || []).map((id) => memById[id]).filter(Boolean);
  const qbg = (i) => (Math.floor(i / 3) % 2 === 0 ? '#fafaf9' : '#f1f5f9');
  const todayLeft = (todayFrac || 0) * TRACK_W;

  // Lane packing — çakışmayan çubuklar aynı satıra
  const laid = items.map((it) => ({ it, px: barPx(it, year, mw) })).sort((a, b) => a.px.left - b.px.left || b.px.width - a.px.width);
  const laneRight = [];
  for (const L of laid) {
    let lane = laneRight.findIndex((r) => L.px.left >= r + 6);
    if (lane === -1) { lane = laneRight.length; laneRight.push(0); }
    laneRight[lane] = L.px.left + L.px.width;
    L.lane = lane;
  }
  const laneCount = Math.max(1, laneRight.length);
  const laneById = Object.fromEntries(laid.map((L) => [L.it.id, L.lane]));

  const sel = editingId ?? detailId;
  const detail = detailId != null ? items.find((i) => i.id === detailId) : null;
  const editing = editingId != null ? items.find((i) => i.id === editingId) : null;
  const selItem = editing || detail;
  const selPx = selItem ? barPx(selItem, year, mw) : null;
  const CARD_W = Math.min(editing ? 420 : 360, Math.max(280, TRACK_W));
  const popTop = selItem ? (laneById[selItem.id] + 1) * ROW_H + 3 : 0;
  const popLeft = selItem ? Math.min(selPx.left, Math.max(0, TRACK_W - CARD_W)) : 0;
  const reserve = editing ? 380 : 250;
  const lanesH = selItem ? Math.max(laneCount * ROW_H, popTop + reserve) : laneCount * ROW_H;

  useEffect(() => {
    if (!ready || !showToday) return;
    const el = scrollRef.current;
    if (el) el.scrollLeft = Math.max(0, todayLeft - el.clientWidth * 0.15);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  return (
    <>
      <p className="sub" style={{ margin: '0 0 8px', fontSize: 12 }}>💡 Çubuğa tıkla → altında detay kartı açılır.</p>

      <div className="card" ref={scrollRef} style={{ overflowX: 'auto', padding: '16px 14px 12px' }}>
        <div style={{ width: TRACK_W, position: 'relative' }}>
          {showToday && (
            <div style={{ position: 'absolute', top: 20, bottom: 0, left: todayLeft, width: 2, background: '#e11d48', zIndex: 3, pointerEvents: 'none' }}>
              <span style={{ position: 'absolute', top: -16, left: -14, fontSize: 9.5, fontWeight: 700, color: '#e11d48', background: '#fff', padding: '0 3px', whiteSpace: 'nowrap' }}>bugün</span>
            </div>
          )}

          <div style={{ display: 'flex', marginBottom: 3 }}>
            {[0, 1, 2, 3].map((q) => <div key={q} style={{ width: 3 * mw, flexShrink: 0, textAlign: 'center', fontSize: 11, fontWeight: 700, letterSpacing: 0.4, color: '#94a3b8' }}>Çeyrek {q + 1}</div>)}
          </div>
          <div style={{ display: 'flex', marginBottom: 4 }}>
            {AYT.map((a, i) => <div key={i} style={{ width: mw, flexShrink: 0, textAlign: 'center', fontSize: 13, fontWeight: 600, color: '#44403c', padding: '7px 0', background: qbg(i) }}>{mw < 84 ? AYK[i] : a}</div>)}
          </div>

          {items.length === 0 && <p className="sub" style={{ margin: '8px 0' }}>{year} yılında planlı madde yok. Aşağıdan ekle.</p>}

          {/* Lane alanı */}
          <div style={{ position: 'relative', height: lanesH }}>
            <div style={{ position: 'absolute', top: 0, left: 0, height: laneCount * ROW_H, display: 'flex', width: TRACK_W }}>
              {Array.from({ length: 12 }, (_, i) => <div key={i} style={{ width: mw, flexShrink: 0, background: qbg(i), borderRight: i < 11 ? '1px solid #fff' : 'none', height: '100%' }} />)}
            </div>
            {laid.map(({ it, px, lane }) => {
              const cc = catColor(it.category);
              const isSel = sel === it.id;
              return (
                <button key={it.id} onClick={() => { setDetailId(it.id); setEditingId(null); }} title={`${it.title} · ${rangeLabel(it)}`}
                  style={{ position: 'absolute', top: lane * ROW_H + 3, left: px.left, width: px.width, height: ROW_H - 6, background: cc[0], color: cc[1], border: `1px solid ${isSel ? '#2563eb' : cc[2]}`, boxShadow: isSel ? '0 0 0 2px #bfdbfe' : 'none', borderRadius: 6, display: 'flex', alignItems: 'center', gap: 5, padding: '0 7px', fontSize: 11, fontWeight: 600, overflow: 'hidden', whiteSpace: 'nowrap', cursor: 'pointer', textAlign: 'left', zIndex: isSel ? 5 : 1 }}>
                  <span style={{ width: 7, height: 7, borderRadius: 4, background: STATUS_DOT[it.status] || STATUS_DOT.planlandi, flexShrink: 0 }} />
                  {px.width > 34 ? it.title : ''}
                </button>
              );
            })}

            {/* Detay / düzenleme kartı — tıklanan çubuğun altında */}
            {selItem && (
              <div style={{ position: 'absolute', top: popTop, left: popLeft, width: CARD_W, zIndex: 30, background: '#fff', border: `1px solid ${editing ? '#bfdbfe' : catColor(selItem.category)[2]}`, borderRadius: 12, boxShadow: '0 8px 24px rgba(0,0,0,.14)', padding: '12px 14px' }}>
                {editing ? (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <h2 style={{ margin: 0, fontSize: 13.5, color: '#1d4ed8' }}>✏️ Düzenle</h2>
                      <button onClick={() => setEditingId(null)} style={{ ...zBtn, width: 'auto', padding: '0 9px', fontSize: 12 }}>✕</button>
                    </div>
                    <form key={editing.id} action={updatePlanItem} style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center' }}>
                      <input type="hidden" name="id" value={editing.id} />
                      <input name="title" defaultValue={editing.title} style={{ ...inS, flex: '1 1 100%' }} />
                      <input name="category" list="plancats" defaultValue={editing.category || ''} placeholder="kategori" style={{ ...inS, flex: '1 1 130px' }} />
                      <select name="status" defaultValue={editing.status || 'planlandi'} style={inS}>{Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                      <label style={{ fontSize: 11.5, color: '#78716c' }}>Baş.<input type="date" name="start_date" defaultValue={editing.start_date || ''} style={{ ...inS, marginLeft: 4 }} /></label>
                      <label style={{ fontSize: 11.5, color: '#78716c' }}>Bit.<input type="date" name="end_date" defaultValue={editing.end_date || ''} style={{ ...inS, marginLeft: 4 }} /></label>
                      <MultiPicker members={members} defaultSelected={editing.assignee_ids || []} name="assignee_ids" />
                      <input name="description" defaultValue={editing.description || ''} placeholder="açıklama" style={{ ...inS, flex: '1 1 100%' }} />
                      <SaveButton style={{ padding: '7px 15px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 500, cursor: 'pointer' }} />
                    </form>
                  </>
                ) : (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 7, flexWrap: 'wrap' }}>
                      {detail.category && <span style={{ fontSize: 11, fontWeight: 700, color: catColor(detail.category)[1], background: catColor(detail.category)[0], border: `1px solid ${catColor(detail.category)[2]}`, borderRadius: 11, padding: '2px 9px' }}>{detail.category}</span>}
                      <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: '#57534e' }}><span style={{ width: 8, height: 8, borderRadius: 4, background: STATUS_DOT[detail.status] || STATUS_DOT.planlandi }} />{STATUS_LABEL[detail.status] || 'Planlandı'}</span>
                      <button onClick={() => setDetailId(null)} style={{ ...zBtn, marginLeft: 'auto', width: 'auto', padding: '0 9px', fontSize: 12 }}>✕</button>
                    </div>
                    <div style={{ fontSize: 14.5, fontWeight: 600, color: '#1c1917', marginBottom: 5 }}>{detail.title}</div>
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 12.5, color: '#57534e', marginBottom: detail.description ? 7 : 10 }}>
                      <span>📅 {rangeLabel(detail)}</span>
                      {namesOf(detail).length > 0 && <span style={{ color: '#2563eb' }}>👤 {namesOf(detail).join(', ')}</span>}
                    </div>
                    {detail.description && <p style={{ margin: '0 0 10px', fontSize: 13, color: '#44403c', lineHeight: 1.5 }}>{detail.description}</p>}
                    <div style={{ display: 'flex', gap: 7 }}>
                      <button onClick={() => setEditingId(detail.id)} style={{ padding: '6px 13px', borderRadius: 8, border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1d4ed8', fontSize: 12.5, fontWeight: 500, cursor: 'pointer' }}>✏️ Düzenle</button>
                      <form action={deletePlanItem} onSubmit={(e) => { if (!confirm(`"${detail.title}" silinsin mi?`)) e.preventDefault(); }}>
                        <input type="hidden" name="id" value={detail.id} />
                        <button type="submit" style={{ padding: '6px 13px', borderRadius: 8, border: '1px solid #fecaca', background: '#fff', color: '#dc2626', fontSize: 12.5, cursor: 'pointer' }}>🗑 Sil</button>
                      </form>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
