'use client';

// WhatsApp düzeninde sohbet penceresi. Panel (web/app/influencer/basvurular/WaChat.js) ile portal
// (portal/components/WaChat.js) AYNI dosyayı kullanır — birinde değişiklik yaparsan diğerine de kopyala.
//
// Veri kaynağından bağımsızdır: mesajları, gönderme fonksiyonunu ve tarayıcı Supabase istemcisini dışarıdan alır.
// Ekler özel 'application-files' bucket'ına <applicationId>/ altına yüklenir, imzalı bağlantıyla gösterilir.

import { useEffect, useMemo, useRef, useState } from 'react';

export const BUCKET = 'application-files';
const MB = 1024 * 1024;
export const LIMITS = { video: 50 * MB, image: 10 * MB, file: 20 * MB, videoSeconds: 180, files: 5 };
const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,video/mp4,video/quicktime,video/webm,video/x-m4v,application/pdf,text/plain,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip';

const C = {
  head: '#f0f2f5', wall: '#efeae2', mine: '#d9fdd3', theirs: '#ffffff', ink: '#111b21', meta: '#667781',
  green: '#00a884', blue: '#53bdeb', line: '#e9edef', notice: '#ffeecd',
};
const kind = (type) => (String(type).startsWith('video/') ? 'video' : String(type).startsWith('image/') ? 'image' : 'file');
const size = (n) => (n >= MB ? `${(n / MB).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const hm = (d) => new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }).format(new Date(d));
const dayKey = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date(d));
function dayLabel(d) {
  const k = dayKey(d);
  const today = dayKey(new Date());
  const y = dayKey(new Date(Date.now() - 864e5));
  if (k === today) return 'Bugün';
  if (k === y) return 'Dün';
  return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' }).format(new Date(d));
}
const safeName = (n) => String(n).normalize('NFKD').replace(/[^\w.-]+/g, '_').replace(/_+/g, '_').slice(-80) || 'dosya';

function videoSeconds(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(v.duration); };
    v.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    v.src = url;
  });
}

// Tarayıcıda ön denetim; kesin sınır veritabanında (bucket + application_clean_attachments).
async function checkFile(file) {
  const k = kind(file.type);
  const max = LIMITS[k];
  if (file.size > max) return `${file.name}: ${k === 'video' ? 'video' : k === 'image' ? 'resim' : 'dosya'} en çok ${max / MB} MB olabilir (${size(file.size)})`;
  if (k === 'video') {
    const s = await videoSeconds(file);
    if (s && s > LIMITS.videoSeconds) return `${file.name}: video en çok ${LIMITS.videoSeconds / 60} dakika olabilir (${Math.round(s)} sn)`;
  }
  return null;
}

const Ticks = ({ read }) => (
  <svg viewBox="0 0 16 11" width="16" height="11" aria-label={read ? 'Okundu' : 'İletildi'} style={{ marginLeft: 3, flex: 'none' }}>
    <path fill={read ? C.blue : C.meta} d="M11.07.65 10.4.12a.47.47 0 0 0-.66.08L4.32 7.18 2.3 5.28a.47.47 0 0 0-.66.02l-.6.64a.47.47 0 0 0 .02.66l2.95 2.77c.2.18.5.16.67-.05L11.15 1.3a.47.47 0 0 0-.08-.66Z" />
    {read !== null && <path fill={read ? C.blue : C.meta} d="m15.07.65-.67-.53a.47.47 0 0 0-.66.08L8.32 7.18l-.6-.56-.67.85 1.07 1c.2.18.5.16.67-.05L15.15 1.3a.47.47 0 0 0-.08-.66Z" />}
  </svg>
);

function Attachment({ a, url }) {
  const k = kind(a.type);
  if (k === 'image') {
    return url
      ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={a.name} style={{ display: 'block', width: '100%', maxWidth: 280, maxHeight: 320, objectFit: 'cover', borderRadius: 6 }} /></a>
      : <div style={{ width: 240, height: 160, borderRadius: 6, background: '#dfe5e7' }} />;
  }
  if (k === 'video') {
    return url
      ? <video src={url} controls preload="metadata" playsInline style={{ display: 'block', width: '100%', maxWidth: 300, maxHeight: 360, borderRadius: 6, background: '#000' }} />
      : <div style={{ width: 260, height: 160, borderRadius: 6, background: '#1f2c34' }} />;
  }
  const ext = (a.name.split('.').pop() || 'DOSYA').slice(0, 4).toUpperCase();
  return (
    <a href={url || undefined} target="_blank" rel="noreferrer" download={a.name}
      style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 6, background: 'rgba(11,20,26,0.05)', color: C.ink, textDecoration: 'none', minWidth: 220 }}>
      <span style={{ flex: 'none', width: 34, height: 40, borderRadius: 4, background: ext === 'PDF' ? '#e94235' : '#5f8ad6', color: '#fff', fontSize: 9.5, fontWeight: 700, display: 'grid', placeItems: 'center' }}>{ext}</span>
      <span style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 200 }}>{a.name}</span>
        <span style={{ fontSize: 11.5, color: C.meta }}>{size(a.size || 0)} · İndir</span>
      </span>
    </a>
  );
}

export default function WaChat({
  supabase, applicationId, me, messages, onSend, title, subtitle, onClose,
  disabled = false, disabledText = 'Bu sohbete artık mesaj yazılamaz.', emptyText, footer, height = 460,
}) {
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]); // { file, key }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [urls, setUrls] = useState({});
  const listRef = useRef(null);
  const fileRef = useRef(null);
  const taRef = useRef(null);

  // Ekler için imzalı bağlantılar (1 saat).
  const paths = useMemo(() => (messages || []).flatMap((m) => (m.attachments || []).map((a) => a.path)), [messages]);
  useEffect(() => {
    const need = paths.filter((p) => !urls[p]);
    if (!need.length || !supabase) return;
    supabase.storage.from(BUCKET).createSignedUrls(need, 3600).then(({ data }) => {
      if (!data) return;
      setUrls((cur) => ({ ...cur, ...Object.fromEntries(data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl])) }));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paths.join('|'), supabase]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages?.length, Object.keys(urls).length]);

  useEffect(() => { // yazdıkça büyüyen alan (en çok ~5 satır)
    const t = taRef.current;
    if (!t) return;
    t.style.height = 'auto';
    t.style.height = `${Math.min(t.scrollHeight, 120)}px`;
  }, [text]);

  const pick = async (list) => {
    setError(null);
    const incoming = Array.from(list || []);
    if (files.length + incoming.length > LIMITS.files) return setError(`Bir mesaja en çok ${LIMITS.files} dosya eklenebilir.`);
    const ok = [];
    for (const f of incoming) {
      const err = await checkFile(f);
      if (err) { setError(err); continue; }
      ok.push({ file: f, key: `${f.name}-${f.size}-${Math.random()}` });
    }
    setFiles((cur) => [...cur, ...ok]);
  };

  const send = async () => {
    const body = text.trim();
    if ((!body && !files.length) || busy || disabled) return;
    setBusy(true); setError(null);
    const attachments = [];
    for (const { file } of files) {
      const path = `${applicationId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName(file.name)}`;
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined, upsert: false });
      if (upErr) {
        setBusy(false);
        const tooBig = /exceeded|too large|413/i.test(upErr.message);
        return setError(tooBig ? `${file.name}: dosya sınırı aşıldı.` : `${file.name} yüklenemedi: ${upErr.message}`);
      }
      attachments.push({ path, name: file.name, type: file.type, size: file.size });
    }
    const r = await onSend({ body, attachments }).catch((e) => ({ error: e.message }));
    setBusy(false);
    if (r?.error) return setError(r.error);
    setText(''); setFiles([]);
    taRef.current?.focus();
  };

  let lastDay = null;
  const list = messages || [];
  const initial = String(title || '?').trim().charAt(0).toLocaleUpperCase('tr');

  return (
    <div style={{ border: `1px solid ${C.line}`, borderRadius: 8, overflow: 'hidden', display: 'flex', flexDirection: 'column', height, background: C.wall, fontFamily: 'inherit', color: C.ink }}>
      {/* Üst çubuk */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 14px', background: C.head, borderBottom: `1px solid ${C.line}` }}>
        <span aria-hidden style={{ width: 38, height: 38, borderRadius: 999, background: '#dfe5e7', color: '#54656f', display: 'grid', placeItems: 'center', fontWeight: 600, fontSize: 16, flex: 'none' }}>{initial}</span>
        <span style={{ minWidth: 0, flex: 1 }}>
          <span style={{ display: 'block', fontSize: 15.5, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
          {subtitle && <span style={{ display: 'block', fontSize: 12.5, color: C.meta, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{subtitle}</span>}
        </span>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Sohbeti kapat" style={{ border: 0, background: 'none', cursor: 'pointer', color: '#54656f', fontSize: 22, lineHeight: 1, padding: 4 }}>×</button>
        )}
      </div>

      {/* Mesajlar */}
      <div ref={listRef} aria-live="polite" style={{
        flex: 1, overflowY: 'auto', padding: '12px 4% 8px',
        backgroundImage: 'radial-gradient(rgba(11,20,26,0.045) 1px, transparent 1px)', backgroundSize: '14px 14px',
      }}>
        {messages === null && <p style={{ textAlign: 'center', color: C.meta, fontSize: 13 }}>Yükleniyor…</p>}
        {messages !== null && (
          <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0 12px' }}>
            <span style={{ background: C.notice, color: '#54656f', fontSize: 12.5, padding: '6px 12px', borderRadius: 8, textAlign: 'center', maxWidth: 420, boxShadow: '0 1px 0.5px rgba(11,20,26,0.13)' }}>
              {emptyText || 'Bu sohbet bu başvuruya özeldir.'} Video en çok {LIMITS.videoSeconds / 60} dk / {LIMITS.video / MB} MB, resim {LIMITS.image / MB} MB, belge {LIMITS.file / MB} MB.
            </span>
          </div>
        )}
        {list.map((m, idx) => {
          const mine = m.sender === me;
          const d = dayKey(m.created_at);
          const sep = d !== lastDay;
          lastDay = d;
          const prev = list[idx - 1];
          const firstOfGroup = sep || !prev || prev.sender !== m.sender;
          const atts = m.attachments || [];
          return (
            <div key={m.id}>
              {sep && (
                <div style={{ display: 'flex', justifyContent: 'center', margin: '10px 0' }}>
                  <span style={{ background: '#fff', color: C.meta, fontSize: 12.5, padding: '5px 12px', borderRadius: 8, boxShadow: '0 1px 0.5px rgba(11,20,26,0.13)' }}>{dayLabel(m.created_at)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', marginTop: firstOfGroup ? 8 : 2 }}>
                <div style={{
                  position: 'relative', maxWidth: 'min(78%, 520px)', padding: atts.length ? 4 : '6px 8px 8px 9px',
                  background: mine ? C.mine : C.theirs, borderRadius: 8,
                  ...(firstOfGroup ? (mine ? { borderTopRightRadius: 0 } : { borderTopLeftRadius: 0 }) : {}),
                  boxShadow: '0 1px 0.5px rgba(11,20,26,0.13)',
                }}>
                  {firstOfGroup && (
                    <span aria-hidden style={{
                      position: 'absolute', top: 0, [mine ? 'right' : 'left']: -8, width: 8, height: 13,
                      background: mine ? C.mine : C.theirs, clipPath: mine ? 'polygon(0 0, 100% 0, 0 100%)' : 'polygon(0 0, 100% 0, 100% 100%)',
                    }} />
                  )}
                  {atts.length > 0 && (
                    <div style={{ display: 'grid', gap: 4 }}>
                      {atts.map((a) => <Attachment key={a.path} a={a} url={urls[a.path]} />)}
                    </div>
                  )}
                  <div style={{ padding: atts.length ? '4px 4px 2px' : 0 }}>
                    {m.body && <span style={{ fontSize: 14.2, lineHeight: '19px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.body}</span>}
                    {/* saat + tikler balonun sağ altında, metnin akışında yer ayırarak */}
                    <span style={{ float: 'right', display: 'inline-flex', alignItems: 'center', margin: m.body ? '6px 0 -5px 10px' : '0 0 -2px 10px', fontSize: 11, color: C.meta, lineHeight: '15px' }}>
                      {hm(m.created_at)}{mine && <Ticks read={Boolean(m.read_at)} />}
                    </span>
                    <span style={{ display: 'block', clear: 'both' }} />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Yazma çubuğu */}
      <div style={{ background: C.head, padding: '6px 10px 8px', display: 'grid', gap: 6 }}>
        {error && <div role="alert" style={{ fontSize: 13, color: '#b42318', background: '#fdecea', padding: '6px 10px', borderRadius: 6 }}>{error}</div>}
        {files.length > 0 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {files.map(({ file, key }) => (
              <span key={key} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#fff', border: `1px solid ${C.line}`, borderRadius: 999, padding: '3px 6px 3px 10px', fontSize: 12.5, maxWidth: 260 }}>
                <span aria-hidden>{kind(file.type) === 'video' ? '🎬' : kind(file.type) === 'image' ? '🖼️' : '📄'}</span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.name}</span>
                <span style={{ color: C.meta, flex: 'none' }}>{size(file.size)}</span>
                <button type="button" disabled={busy} onClick={() => setFiles((cur) => cur.filter((x) => x.key !== key))} aria-label={`${file.name} kaldır`}
                  style={{ border: 0, background: 'none', cursor: 'pointer', color: C.meta, fontSize: 15, lineHeight: 1, padding: '0 2px' }}>×</button>
              </span>
            ))}
          </div>
        )}
        {disabled ? (
          <div style={{ textAlign: 'center', fontSize: 13, color: C.meta, padding: '8px 0' }}>{disabledText}</div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
            <input ref={fileRef} type="file" multiple accept={ACCEPT} hidden onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} aria-label="Dosya, resim ya da video ekle" title="Dosya, resim ya da video ekle"
              style={{ flex: 'none', width: 40, height: 40, border: 0, borderRadius: 999, background: 'none', cursor: 'pointer', display: 'grid', placeItems: 'center', color: '#54656f' }}>
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><path fill="currentColor" d="M1.82 12.5a5.6 5.6 0 0 1 1.65-3.98l7.06-7.06a4.13 4.13 0 0 1 5.84 5.84l-6.36 6.36a2.64 2.64 0 0 1-3.73-3.73l5.65-5.65 1.06 1.06-5.65 5.65a1.14 1.14 0 0 0 1.6 1.61l6.37-6.36a2.63 2.63 0 0 0-3.72-3.72L4.53 9.58a4.12 4.12 0 0 0 5.83 5.83l6.36-6.36 1.06 1.06-6.36 6.36A5.62 5.62 0 0 1 1.82 12.5Z" transform="rotate(45 12 12)" /></svg>
            </button>
            <textarea ref={taRef} rows={1} value={text} maxLength={2000} disabled={busy} placeholder="Mesaj yazın"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
              onPaste={(e) => { if (e.clipboardData?.files?.length) { e.preventDefault(); pick(e.clipboardData.files); } }}
              style={{ flex: 1, minWidth: 0, resize: 'none', border: 0, outline: 'none', borderRadius: 8, padding: '10px 12px', fontSize: 15, lineHeight: '20px', fontFamily: 'inherit', background: '#fff', color: C.ink, boxShadow: 'none', minHeight: 40 }} />
            <button type="button" onClick={send} disabled={busy || (!text.trim() && !files.length)} aria-label="Gönder"
              style={{ flex: 'none', width: 42, height: 42, border: 0, borderRadius: 999, background: C.green, color: '#fff', cursor: 'pointer', display: 'grid', placeItems: 'center', opacity: busy || (!text.trim() && !files.length) ? 0.55 : 1 }}>
              {busy
                ? <span style={{ fontSize: 11 }}>…</span>
                : <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path fill="currentColor" d="M1.1 21.76 23 12 1.1 2.24 1.09 9.83 16.8 12 1.09 14.17z" /></svg>}
            </button>
          </div>
        )}
        {footer}
      </div>
    </div>
  );
}
