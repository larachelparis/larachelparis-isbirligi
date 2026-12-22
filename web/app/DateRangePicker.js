'use client';
import { useState, useRef, useEffect } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { presetRange, isoDate as iso, parseDate as parse, PRESETS_HIZLI, PRESETS_UZUN, ALL_PRESETS } from '../lib/dateRange';

const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const AY_UZUN = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUN = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];

const fmt = (d) => (d ? `${d.getDate()} ${AY[d.getMonth()]} ${d.getFullYear()}` : '—');
const addM = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, d.getDate());
const sameDay = (a, b) => a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

function MonthGrid({ view, from, to, onPick }) {
  const y = view.getFullYear(), m = view.getMonth();
  const first = new Date(y, m, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= days; d++) cells.push(new Date(y, m, d));
  const inRange = (d) => from && to && d >= from && d <= to;
  return (
    <div style={{ flex: 1 }}>
      <p style={{ textAlign: 'center', fontWeight: 600, fontSize: 14, margin: '0 0 8px' }}>{AY_UZUN[m]} {y}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 2 }}>
        {GUN.map((g) => <div key={g} style={{ textAlign: 'center', fontSize: 11, color: '#a8a29e', padding: '2px 0' }}>{g}</div>)}
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const edge = sameDay(d, from) || sameDay(d, to);
          const mid = inRange(d) && !edge;
          return (
            <button key={i} type="button" onClick={() => onPick(d)}
              style={{ border: 'none', cursor: 'pointer', fontSize: 13, padding: '6px 0', borderRadius: edge ? 8 : 0,
                background: edge ? '#10b981' : mid ? '#ecfdf5' : 'transparent', color: edge ? '#fff' : '#292524', fontWeight: edge ? 700 : 400 }}>
              {d.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function DateRangePicker({ defaultPreset = 'son30' }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const today = new Date();

  const urlFrom = parse(sp.get('from'));
  const urlTo = parse(sp.get('to'));
  const activePreset = sp.get('preset');
  const curFrom = urlFrom || presetRange(defaultPreset, today)[0];
  const curTo = urlTo || presetRange(defaultPreset, today)[1];

  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(curFrom);
  const [to, setTo] = useState(curTo);
  const [view, setView] = useState(new Date(curTo.getFullYear(), curTo.getMonth() - 1, 1));
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  const label = activePreset ? (ALL_PRESETS.find(([k]) => k === activePreset)?.[1] || `${fmt(curFrom)} – ${fmt(curTo)}`) : `${fmt(curFrom)} – ${fmt(curTo)}`;

  function pick(d) {
    if (!from || (from && to)) { setFrom(d); setTo(null); }
    else if (d < from) { setTo(from); setFrom(d); }
    else setTo(d);
  }
  function applyPreset(key) {
    const [s, e] = presetRange(key, today);
    setFrom(s); setTo(e); setView(new Date(e.getFullYear(), e.getMonth() - 1, 1));
    apply(s, e, key);
  }
  function apply(s = from, e = to, preset = null) {
    if (!s || !e) return;
    const params = new URLSearchParams(sp.toString());
    params.set('from', iso(s)); params.set('to', iso(e));
    if (preset) params.set('preset', preset); else params.delete('preset');
    router.push(`${pathname}?${params.toString()}`);
    setOpen(false);
  }

  const chip = (active) => ({ display: 'block', width: '100%', textAlign: 'left', padding: '8px 12px', borderRadius: 8, border: 'none',
    cursor: 'pointer', fontSize: 13, marginBottom: 2, background: active ? '#0f766e' : 'transparent', color: active ? '#fff' : '#44403c', fontWeight: active ? 600 : 400 });

  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button type="button" onClick={() => setOpen((o) => !o)}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '7px 14px', borderRadius: 9, border: '1px solid #e7e5e4', background: '#fff', fontSize: 13, cursor: 'pointer', color: '#292524' }}>
        <span style={{ fontSize: 14 }}>📅</span>{label}<span style={{ color: '#a8a29e', fontSize: 11 }}>▾</span>
      </button>

      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 50, background: '#fff', border: '1px solid #e7e5e4',
          borderRadius: 14, boxShadow: '0 10px 40px rgba(0,0,0,0.14)', display: 'flex', minWidth: 620, maxWidth: '92vw', overflow: 'hidden' }}>
          <div style={{ width: 170, borderRight: '1px solid #f0efed', padding: '10px 8px', maxHeight: 420, overflowY: 'auto', flexShrink: 0 }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: '#a8a29e', letterSpacing: 0.4, margin: '2px 8px 6px' }}>HIZLI</p>
            {PRESETS_HIZLI.map(([k, l]) => <button key={k} type="button" style={chip(activePreset === k)} onClick={() => applyPreset(k)}>{l}</button>)}
            <p style={{ fontSize: 11, fontWeight: 700, color: '#a8a29e', letterSpacing: 0.4, margin: '10px 8px 6px' }}>AYLIK & UZUN VADE</p>
            {PRESETS_UZUN.map(([k, l]) => <button key={k} type="button" style={chip(activePreset === k)} onClick={() => applyPreset(k)}>{l}</button>)}
          </div>
          <div style={{ flex: 1, padding: 16, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <button type="button" onClick={() => setView(addM(view, -1))} style={{ border: 'none', background: '#f5f5f4', borderRadius: 8, padding: '4px 10px', cursor: 'pointer' }}>‹</button>
              <button type="button" onClick={() => setView(addM(view, 1))} style={{ border: 'none', background: '#f5f5f4', borderRadius: 8, padding: '4px 10px', cursor: 'pointer' }}>›</button>
            </div>
            <div style={{ display: 'flex', gap: 20 }}>
              <MonthGrid view={view} from={from} to={to} onPick={pick} />
              <MonthGrid view={addM(view, 1)} from={from} to={to} onPick={pick} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, paddingTop: 12, borderTop: '1px solid #f0efed' }}>
              <span style={{ fontSize: 13, color: '#44403c', border: '1px solid #10b981', borderRadius: 8, padding: '7px 12px', flex: 1, textAlign: 'center' }}>{fmt(from)}</span>
              <span style={{ color: '#a8a29e' }}>–</span>
              <span style={{ fontSize: 13, color: '#44403c', border: '1px solid #e7e5e4', borderRadius: 8, padding: '7px 12px', flex: 1, textAlign: 'center' }}>{fmt(to)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
              <button type="button" onClick={() => setOpen(false)} style={{ padding: '8px 18px', borderRadius: 9, border: '1px solid #e7e5e4', background: '#fff', cursor: 'pointer', fontSize: 13 }}>İptal</button>
              <button type="button" onClick={() => apply()} disabled={!from || !to}
                style={{ padding: '8px 22px', borderRadius: 9, border: 'none', background: from && to ? '#10b981' : '#a8a29e', color: '#fff', cursor: from && to ? 'pointer' : 'default', fontSize: 13, fontWeight: 600 }}>Uygula</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
