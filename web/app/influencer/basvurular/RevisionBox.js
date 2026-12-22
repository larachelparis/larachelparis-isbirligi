'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { requestRevision } from '../portalActions';
import { sendApplicationEmail } from '../applicationEmailActions';
import { buildApplicationEmail } from '../applicationEmail';

// "Revizyon iste": istenen düzenlemeyi yaz → durum "Revizyon istendi" olur;
// "e-postayla bildir" seçiliyse aynı metin influencer'a e-postayla gider (önizlemesi burada).

const btn = { padding: '6px 12px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: '#1c1917' };
const inp = { width: '100%', padding: '7px 9px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13, fontFamily: 'inherit', background: '#fff', minWidth: 0, boxSizing: 'border-box' };

export default function RevisionBox({ applicationId, campaign, name, email, keyConfigured, again = false }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [mail, setMail] = useState(Boolean(email && keyConfigured));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const preview = useMemo(() => buildApplicationEmail({ kind: 'revision', campaign, name, note: feedback }), [campaign, name, feedback]);

  const run = async (test) => {
    if (!feedback.trim()) return setMsg({ ok: false, text: 'İstenen düzenlemeleri yaz.' });
    if (test) {
      setBusy(true); setMsg(null);
      const r = await sendApplicationEmail({ kind: 'revision', applicationId, note: feedback, test: true }).catch((e) => ({ error: e.message }));
      setBusy(false);
      return setMsg(r?.error ? { ok: false, text: r.error } : { ok: true, text: `Deneme ${r.to} adresine gönderildi.` });
    }
    if (mail && !window.confirm(`Revizyon isteği ${email} adresine e-postayla gönderilecek. Devam edilsin mi?`)) return;
    setBusy(true); setMsg(null);
    const r = await requestRevision({ applicationId, feedback }).catch((e) => ({ error: e.message }));
    if (r?.error) { setBusy(false); return setMsg({ ok: false, text: r.error }); }
    let text = 'Revizyon istendi.';
    if (mail) {
      const m = await sendApplicationEmail({ kind: 'revision', applicationId, note: feedback, confirmed: true }).catch((e) => ({ error: e.message }));
      text = m?.error ? `Revizyon istendi ama e-posta gönderilemedi: ${m.error}` : `Revizyon istendi, e-posta ${m.to} adresine gönderildi.`;
    }
    setBusy(false);
    setMsg({ ok: !text.includes('gönderilemedi'), text });
    setOpen(false); setFeedback('');
    router.refresh();
  };

  if (!open) {
    return (
      <>
        <button type="button" onClick={() => setOpen(true)} style={{ ...btn, borderColor: '#b45309', color: '#b45309' }}>{again ? 'Yeniden revizyon iste' : 'Revizyon iste'}</button>
        {msg && <span role="status" style={{ fontSize: 12.5, fontWeight: 600, color: msg.ok ? '#16a34a' : '#b91c1c', flexBasis: '100%' }}>{msg.text}</span>}
      </>
    );
  }

  return (
    <div style={{ flexBasis: '100%', display: 'grid', gap: 8, padding: 12, borderRadius: 10, border: '1px solid #fde68a', background: '#fffbeb', fontSize: 13 }}>
      <b>Revizyon iste</b>
      <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={4} maxLength={3000} autoFocus
        placeholder={'İstenen düzenlemeler — her satır bir madde\nÖrn. Ürün adı ilk 3 saniyede görünsün\n#işbirliği etiketi açıklamaya eklensin'} style={{ ...inp, resize: 'vertical' }} />
      <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <input type="checkbox" checked={mail} disabled={!email || !keyConfigured} onChange={(e) => setMail(e.target.checked)} />
        Influencer'a e-postayla bildir{email ? ` (${email})` : ' — e-posta adresi yok'}{!keyConfigured ? ' — Resend anahtarı tanımlı değil' : ''}
      </label>
      {mail && (
        <div style={{ border: '1px solid #e7e5e4', borderRadius: 8, overflow: 'hidden', background: '#fff' }}>
          <div style={{ padding: '7px 10px', borderBottom: '1px solid #e7e5e4', overflowWrap: 'anywhere' }}><span style={{ color: '#78716c' }}>Konu:</span> <b>{preview.subject}</b></div>
          <iframe title="Revizyon e-postası önizlemesi" srcDoc={preview.html} sandbox="" style={{ width: '100%', height: 420, border: 0, display: 'block', background: '#f3f6f8' }} />
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" onClick={() => run(false)} disabled={busy || !feedback.trim()}
          style={{ ...btn, background: '#b45309', borderColor: '#b45309', color: '#fff', opacity: busy || !feedback.trim() ? 0.5 : 1 }}>
          {busy ? 'İşleniyor…' : mail ? 'Revizyon iste ve e-postayı gönder' : 'Revizyon iste (e-postasız)'}
        </button>
        {mail && <button type="button" onClick={() => run(true)} disabled={busy} style={btn}>Kendime deneme gönder</button>}
        <button type="button" onClick={() => { setOpen(false); setMsg(null); }} disabled={busy} style={btn}>Vazgeç</button>
      </div>
      {msg && <span role="status" style={{ fontWeight: 600, color: msg.ok ? '#16a34a' : '#b91c1c' }}>{msg.text}</span>}
    </div>
  );
}
