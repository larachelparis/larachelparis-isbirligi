'use client';

import { useState, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { FILTER_KEYS } from './filters';

// Başvuru filtre paneli: her seçenekte o filtreyle kaç başvuru kalacağı yazar.
// Seçim URL'ye yazılır (paylaşılabilir, geri tuşuyla döner); Excel aynı URL'yi kullanır.
export default function FilterPanel({ options, total, shown, exportHref }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [ara, setAra] = useState(sp.get('ara') || '');

  const set = (k, v) => {
    const s = new URLSearchParams(sp.toString());
    if (v) s.set(k, v); else s.delete(k);
    start(() => router.push(`${path}${s.toString() ? `?${s}` : ''}`, { scroll: false }));
  };
  const clearAll = () => {
    const s = new URLSearchParams(sp.toString());
    for (const k of FILTER_KEYS) s.delete(k);
    setAra('');
    start(() => router.push(`${path}${s.toString() ? `?${s}` : ''}`, { scroll: false }));
  };
  const active = FILTER_KEYS.filter((k) => k !== 'sirala' && sp.get(k)).length;

  const sel = (k, label, items) => {
    const cur = sp.get(k) || '';
    return (
      <label key={k} className="fp-field">
        <span>{label}</span>
        <select value={cur} onChange={(e) => set(k, e.target.value)} className={cur ? 'on' : ''}>
          <option value="">Hepsi</option>
          {items.map(([v, l, n]) => (
            <option key={v} value={v} disabled={!n && cur !== v}>{l}{n != null ? ` (${n})` : ''}</option>
          ))}
        </select>
      </label>
    );
  };

  return (
    <div className="fp" aria-busy={pending}>
      <form className="fp-search" onSubmit={(e) => { e.preventDefault(); set('ara', ara.trim()); }}>
        <input type="search" value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Ad, e-posta, @hesap ara" aria-label="Başvurularda ara" />
        <button type="submit">Ara</button>
      </form>
      <div className="fp-grid">
        {sel('isaret', 'İşaret', options.isaret)}
        {sel('seviye', 'Seviye', options.seviye)}
        {sel('sehir', 'Şehir', options.sehir)}
        {sel('yas', 'Yaş', options.yas)}
        {sel('cilt', 'Cilt tipi', options.cilt)}
        {sel('takipci', 'Takipçi', options.takipci)}
        {sel('sirala', 'Sırala', options.sirala)}
      </div>
      <div className="fp-foot">
        <span><b>{shown}</b> / {total} başvuru{pending ? ' · yükleniyor…' : ''}</span>
        {active > 0 && <button type="button" className="fp-clear" onClick={clearAll}>Filtreleri temizle ({active})</button>}
        <a className="fp-export" href={exportHref}>Excel’e aktar</a>
      </div>
    </div>
  );
}
