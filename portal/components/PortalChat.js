'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadMessages, postMessage } from '../app/actions';
import { createClient } from '../lib/supabase/client';
import WaChat from './WaChat';
import { BRAND } from '../lib/brand';

// Başvuru kartındaki mesajlaşma (WhatsApp düzeni). Okunmamış mesaj varsa açık gelir;
// açıkken yeni mesajlar 15 sn'de bir çekilir.
const POLL_MS = 15000;

export default function PortalChat({ applicationId, title, count = 0, unread = 0, closed = false, autoOpen = false }) {
  const [open, setOpen] = useState(autoOpen || unread > 0);
  const [messages, setMessages] = useState(null);
  const [newCount, setNewCount] = useState(unread);
  const [error, setError] = useState(null);
  const supabase = useMemo(() => createClient(), []);

  const refresh = useCallback(async () => {
    const r = await loadMessages(applicationId).catch((e) => ({ error: e.message }));
    if (r?.error) return setError(r.error);
    setMessages(r.messages);
    setNewCount(0);
  }, [applicationId]);

  useEffect(() => {
    if (!open) return undefined;
    refresh();
    const t = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, POLL_MS);
    return () => clearInterval(t);
  }, [open, refresh]);

  const onSend = async ({ body, attachments }) => {
    const r = await postMessage(applicationId, body, attachments);
    if (r?.error) return r;
    setMessages(r.messages);
    return { ok: true };
  };

  const total = messages ? messages.length : count;

  return (
    <div className="chat">
      {!open ? (
        <button type="button" className="chat-toggle" aria-expanded={false} onClick={() => setOpen(true)}>
          💬 {total ? `Mesajlar (${total})` : `${BRAND.dat} mesaj yaz`}
          {newCount > 0 && <span className="badge">{newCount} yeni</span>}
        </button>
      ) : (
        <>
          {error && <p className="msg err" role="alert">{error}</p>}
          <WaChat
            supabase={supabase} applicationId={applicationId} me="influencer" messages={messages} onSend={onSend}
            title={BRAND.name} subtitle={title} onClose={() => setOpen(false)} height={480}
            emptyText="Bu başvuruyla ilgili sorularını buraya yazabilir, resim, video ya da dosya gönderebilirsin."
            disabled={closed} disabledText="Geri çekilmiş başvuruya mesaj yazılamaz."
          />
        </>
      )}
    </div>
  );
}
