'use client';
import { useState, useEffect } from 'react';
import { updateTeamMember, deleteTeamMember, reorderTeam } from '../actions';
import SaveButton from '../SaveButton';

const inS = { padding: '7px 9px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13 };

export default function TeamList({ members }) {
  const [items, setItems] = useState(members);
  // ekleme/silme sonrası sunucudan gelen güncel listeyi yansıt (sürükleme sırası sort_order ile zaten kalıcı)
  useEffect(() => { setItems(members); }, [members]);
  const [dragId, setDragId] = useState(null);
  const [overId, setOverId] = useState(null);

  function drop(targetId) {
    setOverId(null);
    if (dragId == null || dragId === targetId) { setDragId(null); return; }
    const from = items.findIndex((m) => m.id === dragId);
    const to = items.findIndex((m) => m.id === targetId);
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setItems(next);
    setDragId(null);
    const fd = new FormData();
    fd.set('order', next.map((m) => m.id).join(','));
    reorderTeam(fd);
  }

  return (
    <>
      {items.map((m) => (
        <div key={m.id} draggable
          onDragStart={() => setDragId(m.id)}
          onDragOver={(e) => { e.preventDefault(); setOverId(m.id); }}
          onDragEnd={() => { setDragId(null); setOverId(null); }}
          onDrop={() => drop(m.id)}
          className="card"
          style={{ opacity: m.active ? (dragId === m.id ? 0.4 : 1) : 0.55, display: 'flex', gap: 10, alignItems: 'flex-start', borderColor: overId === m.id && dragId !== m.id ? '#93c5fd' : undefined }}>
          <span title="Sürükleyerek sırala" style={{ cursor: 'grab', color: '#cbc9c4', fontSize: 17, paddingTop: 5, userSelect: 'none', lineHeight: 1 }}>⣿</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <form action={updateTeamMember} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input type="hidden" name="id" value={m.id} />
              <input name="name" defaultValue={m.name} style={{ ...inS, flex: '1 1 150px', fontWeight: 600 }} />
              <input name="role" defaultValue={m.role || ''} placeholder="rol" style={{ ...inS, flex: '1 1 120px' }} />
              <input name="telegram_chat_id" defaultValue={m.telegram_chat_id || ''} placeholder="Telegram chat_id"
                style={{ ...inS, flex: '1 1 150px', borderColor: m.telegram_chat_id ? '#bbf7d0' : '#fecaca' }} />
              <input name="whatsapp_phone" defaultValue={m.whatsapp_phone || ''} placeholder="WhatsApp" style={{ ...inS, flex: '1 1 120px' }} />
              <label style={{ fontSize: 12.5, color: '#57534e', display: 'flex', alignItems: 'center', gap: 4 }}>
                <input type="checkbox" name="active" defaultChecked={m.active} /> aktif
              </label>
              <SaveButton style={{ padding: '7px 12px', borderRadius: 7, border: '1px solid #e7e5e4', background: '#fff', color: '#16a34a', fontSize: 12.5, cursor: 'pointer' }} />
            </form>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 6 }}>
              <form action={deleteTeamMember}>
                <input type="hidden" name="id" value={m.id} />
                <button type="submit" style={{ border: 'none', background: 'none', color: '#dc2626', fontSize: 12, cursor: 'pointer', padding: 0 }}>🗑 Kişiyi sil</button>
              </form>
              <span style={{ fontSize: 11.5, color: m.telegram_chat_id ? '#16a34a' : '#dc2626' }}>
                {m.telegram_chat_id ? '● Telegram bağlı' : '○ Telegram bağlı değil — hatırlatma gitmez'}
              </span>
            </div>
          </div>
        </div>
      ))}
    </>
  );
}
