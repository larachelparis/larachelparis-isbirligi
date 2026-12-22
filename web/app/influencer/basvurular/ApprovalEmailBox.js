'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { sendApplicationEmail } from '../applicationEmailActions';
import { buildApplicationEmail } from '../applicationEmail';

const btn = { padding: '6px 12px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: '#1c1917' };
const inp = { width: '100%', padding: '7px 9px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13, fontFamily: 'inherit', background: '#fff', minWidth: 0 };
const zaman = (d) => (d ? new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }).format(new Date(d)) : '');

// kind: 'approved' | 'shipped' · label: "Onay e-postası" / "Kargo e-postası"
export default function ApprovalEmailBox({ kind, label, applicationId, campaign, name, email, cargo, log, keyConfigured }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [sentNow, setSentNow] = useState(null);
  const preview = useMemo(() => buildApplicationEmail({ kind, campaign, name, note, cargo }), [kind, campaign, name, note, cargo]);

  const sentAt = sentNow || (log?.status === 'sent' ? log.sent_at : null);
  const queued = !sentAt && log?.status === 'queued';
  const wrap = { margin: '0 0 10px', padding: '8px 10px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fafaf9', fontSize: 13 };

  if (sentAt) return <div style={wrap}><b style={{ color: '#16a34a' }}>✓ {label} gönderildi</b> · {zaman(sentAt)} · {email}</div>;
  if (queued) return <div style={wrap}><b style={{ color: '#b45309' }}>{label} kuyrukta kalmış</b> · {zaman(log.created_at)} — gidip gitmediğini Resend panelinden kontrol et; yeniden gönderilmez.</div>;

  const noCargo = kind === 'shipped' && !cargo?.company && !cargo?.tracking;
  const run = async (test) => {
    if (!test && !window.confirm(`${label} ${email} adresine gönderilecek. Geri alınamaz. Devam edilsin mi?`)) return;
    setBusy(true); setMsg(null);
    let res;
    try { res = await sendApplicationEmail({ kind, applicationId, note, confirmed: !test, test }); } catch (e) { res = { error: `Sunucuya ulaşılamadı: ${e.message}` }; }
    setBusy(false);
    if (res?.error) return setMsg({ ok: false, text: res.error });
    if (res.test) return setMsg({ ok: true, text: `Deneme ${res.to} adresine gönderildi.` });
    setSentNow(new Date().toISOString());
    router.refresh();
  };

  return (
    <div style={wrap}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ color: '#57534e' }}>
          {label} henüz gönderilmedi{log?.status === 'failed' ? <span style={{ color: '#b91c1c' }}> · son deneme hata verdi: {log.error}</span> : ''}
        </span>
        <button type="button" onClick={() => setOpen((v) => !v)} style={{ ...btn, marginLeft: 'auto' }} aria-expanded={open}>{open ? 'Kapat' : `${label} gönder`}</button>
      </div>
      {open && (
        <div style={{ marginTop: 10, display: 'grid', gap: 8 }}>
          {!keyConfigured && <p role="alert" style={{ margin: 0, color: '#b91c1c', fontWeight: 600 }}>Resend anahtarı tanımlı değil (RESEND_API_KEY, Vercel project-3t4cf). Önizleme çalışır, gönderim yapılamaz.</p>}
          {!email && <p role="alert" style={{ margin: 0, color: '#b91c1c', fontWeight: 600 }}>Bu kişinin e-posta adresi yok.</p>}
          {noCargo && <p role="alert" style={{ margin: 0, color: '#b45309', fontWeight: 600 }}>Kargo firması ve takip no kayıtlı değil. Aşağıdaki alanlara yazıp “Kaydet”e bas; e-posta kayıtlı bilgiyi kullanır.</p>}
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} placeholder="Ek not (isteğe bağlı; e-postaya bir cümle olarak eklenir)" style={inp} />
          <div style={{ border: '1px solid #e7e5e4', borderRadius: 8, overflow: 'hidden', background: '#fff' }}>
            <div style={{ padding: '7px 10px', borderBottom: '1px solid #e7e5e4', overflowWrap: 'anywhere' }}><span style={{ color: '#78716c' }}>Kime:</span> {email || '–'} · <span style={{ color: '#78716c' }}>Konu:</span> <b>{preview.subject}</b></div>
            <iframe title={`${label} önizlemesi`} srcDoc={preview.html} sandbox="" style={{ width: '100%', height: 480, border: 0, display: 'block', background: '#f3f6f8' }} />
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" onClick={() => run(false)} disabled={busy || !keyConfigured || !email}
              style={{ ...btn, background: '#1c1917', borderColor: '#1c1917', color: '#fff', opacity: busy || !keyConfigured || !email ? 0.45 : 1 }}>
              {busy ? 'Gönderiliyor…' : 'Onaylıyorum, gönder'}
            </button>
            <button type="button" onClick={() => run(true)} disabled={busy || !keyConfigured} style={{ ...btn, opacity: busy || !keyConfigured ? 0.45 : 1 }}>Kendime deneme gönder</button>
            <span style={{ color: '#78716c', fontSize: 12.5 }}>Bu başvuru için yalnız bir kez gönderilir.</span>
          </div>
          {msg && <p role="status" style={{ margin: 0, fontWeight: 600, color: msg.ok ? '#16a34a' : '#b91c1c' }}>{msg.text}</p>}
        </div>
      )}
    </div>
  );
}
