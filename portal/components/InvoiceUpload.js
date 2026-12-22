'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../lib/supabase/client';
import { addInvoice } from '../app/actions';
import { PAID_NOTICE } from '../lib/notices';

// Ücretli projede fatura yükleme (yalnız PDF, en çok 10 MB). Dosya özel depoya gider; yalnız sen ve marka ekibi görür.
const BUCKET = 'application-files';
const MAX = 10 * 1024 * 1024;
const tarih = (d) => new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', timeZone: 'Europe/Istanbul' }).format(new Date(d));

export default function InvoiceUpload({ applicationId, invoices = [], canUpload = true }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [urls, setUrls] = useState({});
  const ref = useRef(null);

  useEffect(() => {
    const paths = invoices.map((v) => v.path);
    if (!paths.length) return;
    supabase.storage.from(BUCKET).createSignedUrls(paths, 3600).then(({ data }) => {
      if (data) setUrls(Object.fromEntries(data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl])));
    });
  }, [invoices, supabase]);

  const upload = async (file) => {
    setMsg(null);
    if (!file) return;
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isPdf) return setMsg({ ok: false, text: 'Fatura PDF dosyası olmalı.' });
    if (file.size > MAX) return setMsg({ ok: false, text: 'Fatura en çok 10 MB olabilir.' });
    setBusy(true);
    const safe = file.name.normalize('NFKD').replace(/[^\w.-]+/g, '_').slice(-80);
    const path = `${applicationId}/fatura-${Date.now()}-${safe}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: 'application/pdf', upsert: false });
    if (error) { setBusy(false); return setMsg({ ok: false, text: `Yüklenemedi: ${error.message}` }); }
    const r = await addInvoice(applicationId, path, file.name).catch((e) => ({ error: e.message }));
    setBusy(false);
    if (r?.error) return setMsg({ ok: false, text: r.error });
    setMsg({ ok: true, text: 'Fatura yüklendi.' });
    router.refresh();
  };

  return (
    <div className="invoice">
      <strong>Fatura</strong>
      <p className="small muted" style={{ margin: 0 }}>{PAID_NOTICE} Faturanı PDF olarak buradan yükleyebilirsin.</p>
      {invoices.length > 0 && (
        <ul>
          {invoices.map((v) => (
            <li key={v.id}>
              <span className="pdf">PDF</span>
              {urls[v.path] ? <a href={urls[v.path]} target="_blank" rel="noreferrer">{v.name}</a> : <span>{v.name}</span>}
              <span className="small muted">{tarih(v.created_at)}</span>
            </li>
          ))}
        </ul>
      )}
      {canUpload && (
        <div>
          <input ref={ref} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
          <button type="button" className="btn ghost" disabled={busy} onClick={() => ref.current?.click()}>
            {busy ? 'Yükleniyor…' : invoices.length ? 'Yeni fatura yükle' : 'Fatura yükle (PDF)'}
          </button>
        </div>
      )}
      {msg && <p className={`msg ${msg.ok ? 'ok' : 'err'}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
    </div>
  );
}
