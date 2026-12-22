'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { bulkApplications } from '../portalActions';

// Toplu işlem çubuğu: kartlardaki "Seç" kutularını (input[data-bulk]) izler.
// Seçim olunca alttan yapışkan çubuk çıkar. Hiçbir işlem e-posta göndermez; Sil kalıcıdır (onay sorar).
const sel = () => [...document.querySelectorAll('input[data-bulk]')];

export default function BulkBar({ total }) {
  const router = useRouter();
  const [ids, setIds] = useState([]);
  const [msg, setMsg] = useState(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const sync = () => setIds(sel().filter((x) => x.checked).map((x) => x.value));
    document.addEventListener('change', sync);
    sync();
    return () => document.removeEventListener('change', sync);
  }, []);

  const setAll = (on) => {
    for (const x of sel()) x.checked = on;
    setIds(on ? sel().map((x) => x.value) : []);
  };

  const run = (op, label, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setMsg(null);
    start(async () => {
      const r = await bulkApplications({ ids, op });
      if (r?.error) { setMsg({ err: true, text: r.error }); return; }
      const skipped = r.asked - r.changed;
      setMsg({ text: op === 'delete' ? `${label}: ${r.changed} başvuru silindi.` : `${label}: ${r.changed} kayıt güncellendi${skipped > 0 && ['approved', 'waitlist', 'rejected'].includes(op) ? ` · ${skipped} başvuru karar aşamasında olmadığı için atlandı` : ''}.` });
      setAll(false);
      router.refresh();
    });
  };

  const n = ids.length;
  return (
    <>
      <div className="bulk-top">
        <label><input type="checkbox" checked={n > 0 && n === total} ref={(el) => { if (el) el.indeterminate = n > 0 && n < total; }} onChange={(e) => setAll(e.target.checked)} /> Tümünü seç</label>
        {msg && <span className={msg.err ? 'bulk-msg err' : 'bulk-msg'} role="status">{msg.text}</span>}
      </div>
      {n > 0 && (
        <div className="bulk-bar" role="toolbar" aria-label="Toplu işlem" aria-busy={pending}>
          <b>{n} seçili</b>
          <button type="button" className="ok" disabled={pending} onClick={() => run('approved', 'Onaylandı', `${n} başvuru onaylansın mı?\nE-posta gitmez; onay e-postasını her kartta ayrıca önizleyip gönderirsin.`)}>Onayla</button>
          <button type="button" disabled={pending} onClick={() => run('waitlist', 'Yedeğe alındı')}>Yedeğe al</button>
          <button type="button" disabled={pending} onClick={() => run('rejected', 'Reddedildi', `${n} başvuru reddedilsin mi? (E-posta gitmez.)`)}>Reddet</button>
          <span className="sep" aria-hidden />
          <button type="button" disabled={pending} onClick={() => run('reviewed', 'İncelendi')}>İncelendi</button>
          <button type="button" disabled={pending} onClick={() => run('favorite', 'Favorilere eklendi')}>★ Favori</button>
          <button type="button" className="danger" disabled={pending} onClick={() => run('delete', 'Silindi', `${n} başvuru kalıcı olarak silinsin mi?\n\nBaşvuruyla birlikte mesajları, içerik teslimleri ve faturaları da silinir. Geri alınamaz.\nKişinin kaydı ve açılmış Shopify siparişleri silinmez.`)}>Sil</button>
          <button type="button" className="ghost" disabled={pending} onClick={() => setAll(false)}>Seçimi kaldır</button>
        </div>
      )}
    </>
  );
}
