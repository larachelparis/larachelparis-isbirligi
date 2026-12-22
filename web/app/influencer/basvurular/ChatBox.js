'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '../../../lib/supabase/client';
import { loadApplicationMessages, sendApplicationMessage, markApplicationMessagesRead } from '../messageActions';
import { sendApplicationEmail } from '../applicationEmailActions';
import WaChat from './WaChat';

// Başvuru kartındaki mesajlaşma (WhatsApp düzeni). Influencer portaldaki "Başvurularım"dan yanıtlar.
// Mesaj e-posta göndermez; "e-postayla da haber ver" işaretliyse onaydan sonra kopyası e-postayla gider.

const btn = { padding: '6px 12px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: '#1c1917' };
const POLL_MS = 15000;

export default function ChatBox({ applicationId, initial = [], name, email, keyConfigured, closed, campaignTitle }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(initial);
  const [mail, setMail] = useState(false);
  const [note, setNote] = useState(null);
  const supabase = useMemo(() => createClient(), []);

  const unread = messages.filter((m) => m.sender === 'influencer' && !m.read_at).length;
  const first = String(name || '').trim().split(/\s+/)[0] || 'Influencer';

  const markRead = useCallback(async (list) => {
    if (!list.some((m) => m.sender === 'influencer' && !m.read_at)) return;
    const r = await markApplicationMessagesRead(applicationId).catch(() => null);
    if (r?.ok) {
      const now = new Date().toISOString();
      setMessages((cur) => cur.map((m) => (m.sender === 'influencer' && !m.read_at ? { ...m, read_at: now } : m)));
    }
  }, [applicationId]);

  // Açıkken yeni mesajları periyodik çek (sekme görünürken).
  useEffect(() => {
    if (!open) return undefined;
    markRead(messages);
    const t = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      const r = await loadApplicationMessages(applicationId).catch(() => null);
      if (r?.messages) { setMessages(r.messages); markRead(r.messages); }
    }, POLL_MS);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, applicationId]);

  const onSend = async ({ body, attachments }) => {
    if (mail && !window.confirm(`Mesajın kopyası ${email} adresine e-postayla da gönderilecek. Devam edilsin mi?`)) return { error: 'Gönderilmedi.' };
    setNote(null);
    const r = await sendApplicationMessage({ applicationId, body, attachments });
    if (r?.error) return r;
    setMessages((cur) => [...cur, r.message]);
    if (mail) {
      const text = body || `📎 ${attachments.length} dosya gönderdik; portaldan görebilirsin.`;
      const m = await sendApplicationEmail({ kind: 'message', applicationId, note: text, confirmed: true }).catch((e) => ({ error: e.message }));
      setNote(m?.error ? { ok: false, text: `Mesaj gönderildi ama e-posta gidemedi: ${m.error}` } : { ok: true, text: `E-posta ${m.to} adresine gitti.` });
    }
    return { ok: true };
  };

  if (!open) {
    return (
      <div style={{ margin: '0 0 10px' }}>
        <button type="button" onClick={() => setOpen(true)}
          style={{ ...btn, ...(unread ? { borderColor: '#00a884', color: '#008069' } : {}) }}>
          💬 Mesajlar{messages.length ? ` (${messages.length})` : ''}
          {unread > 0 && <span style={{ marginLeft: 6, padding: '1px 7px', borderRadius: 999, background: '#25d366', color: '#fff', fontSize: 11 }}>{unread}</span>}
        </button>
      </div>
    );
  }

  return (
    <div style={{ margin: '0 0 12px', maxWidth: 760 }}>
      <WaChat
        supabase={supabase} applicationId={applicationId} me="admin" messages={messages} onSend={onSend}
        title={name || 'Influencer'} subtitle={campaignTitle} onClose={() => setOpen(false)}
        emptyText={`${first} mesajları portalda “Başvurularım” sayfasında görür ve oradan yanıtlar.`}
        disabled={closed} disabledText="Başvuru geri çekildi; mesaj gönderilemez."
        footer={(
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', fontSize: 12.5, color: '#54656f', padding: '0 4px' }}>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input type="checkbox" checked={mail} disabled={!email || !keyConfigured || closed} onChange={(e) => setMail(e.target.checked)} />
              E-postayla da haber ver{!email ? ' — e-posta adresi yok' : !keyConfigured ? ' — Resend anahtarı tanımlı değil' : ''}
            </label>
            {note && <span role="status" style={{ fontWeight: 600, color: note.ok ? '#008069' : '#b42318' }}>{note.text}</span>}
          </div>
        )}
      />
    </div>
  );
}
