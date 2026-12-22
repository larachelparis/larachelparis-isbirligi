import { createClient } from '../../lib/supabase/server';
import { addTeamMember } from '../actions';
import TeamList from './TeamList';
import SaveButton from '../SaveButton';

export const dynamic = 'force-dynamic';

const inS = { padding: '7px 9px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13 };

export default async function Ekip() {
  const supabase = createClient();
  const { data } = await supabase.from('team_members').select('*')
    .order('sort_order', { ascending: true, nullsFirst: false }).order('id', { ascending: true });
  const list = data || [];
  // Telegram chat_id SAYISAL olmalı; telefon numarası (+90...) veya @kullanıcıadı ile bot mesaj GÖNDEREMEZ
  const validTg = (v) => /^-?\d+$/.test((v || '').trim());
  const linked = list.filter((m) => validTg(m.telegram_chat_id)).length;
  const badTg = list.filter((m) => m.telegram_chat_id && !validTg(m.telegram_chat_id));

  // görev performansı (action_items üzerinden)
  const { data: items } = await supabase.from('action_items').select('status,done,assignee_ids,updated_at');
  const d30 = Date.now() - 30 * 86400000;
  const st = (i) => i.status || (i.done ? 'Tamamlandı' : 'Yapılacak');
  const perf = list.map((m) => {
    const mine = (items || []).filter((i) => (i.assignee_ids || []).includes(m.id));
    const open = mine.filter((i) => st(i) === 'Yapılacak').length;
    const active = mine.filter((i) => st(i) === 'Devam ediyor').length;
    const doneAll = mine.filter((i) => st(i) === 'Tamamlandı');
    const done30 = doneAll.filter((i) => i.updated_at && new Date(i.updated_at).getTime() >= d30).length;
    return { id: m.id, name: m.name, open, active, done30, doneAll: doneAll.length, total: mine.length };
  }).filter((p) => p.total > 0);

  return (
    <>
      <h1 className="h1">Ekip</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        Görevleri atadığın kişiler. Her sabah <b>08:30</b>'da herkese kendi tamamlanmamış işlerinin listesi Telegram'dan gider.
        {list.length > 0 && <> · {linked}/{list.length} kişi Telegram'a bağlı · <span style={{ color: '#a8a29e' }}>soldaki tutamaçtan sürükleyerek sırala</span></>}
      </p>

      {badTg.length > 0 && (
        <div className="card" style={{ background: '#fef2f2', borderColor: '#fecaca' }}>
          <p style={{ margin: 0, fontSize: 13.5, color: '#dc2626' }}>
            ⚠ <b>{badTg.map((m) => (m.name || '').split(' ')[0]).join(', ')}</b> — Telegram alanında telefon numarası/kullanıcı adı yazıyor; bot bunlara mesaj <b>gönderemez</b> (hatırlatma ve raporlar bu kişilere ulaşmıyor).
            Çözüm: kişi Telegram'da <b>@mineaderm_bot</b>'u açıp adını yazsın → sonra <code>backend/get_telegram_ids.py</code> çalıştırılınca sayısal chat_id otomatik kaydedilir.
          </p>
        </div>
      )}

      <div className="card">
        <h2>Yeni kişi ekle</h2>
        <form action={addTeamMember} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 4 }}>
          <input name="name" placeholder="Ad soyad" required style={{ ...inS, flex: '1 1 160px' }} />
          <input name="role" placeholder="Görev/rol (ops.)" style={{ ...inS, flex: '1 1 130px' }} />
          <input name="telegram_chat_id" placeholder="Telegram chat_id (ops.)" style={{ ...inS, flex: '1 1 150px' }} />
          <input name="whatsapp_phone" placeholder="WhatsApp (ops.)" style={{ ...inS, flex: '1 1 130px' }} />
          <SaveButton style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>+ Ekle</SaveButton>
        </form>
      </div>

      {perf.length > 0 && (
        <div className="card">
          <h2>📊 Görev performansı</h2>
          <p className="sub" style={{ margin: '0 0 8px' }}>Öncelikli işler üzerinden. "Tamamlanan (30g)" son 30 günde kapatılan işler.</p>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>Kişi</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Açık</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Devam eden</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Tamamlanan (30g)</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Toplam tamamlanan</th>
            </tr></thead>
            <tbody>
              {perf.sort((a, b) => b.done30 - a.done30 || b.doneAll - a.doneAll).map((p) => (
                <tr key={p.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '6px 0', fontWeight: 500 }}><a href={`/?kisi=${p.id}#isler`} style={{ color: '#2563eb' }}>{p.name}</a></td>
                  <td style={{ textAlign: 'right', color: p.open ? '#d97706' : '#a8a29e' }}>{p.open}</td>
                  <td style={{ textAlign: 'right', color: p.active ? '#2563eb' : '#a8a29e' }}>{p.active}</td>
                  <td style={{ textAlign: 'right', color: '#16a34a', fontWeight: 600 }}>{p.done30}</td>
                  <td style={{ textAlign: 'right', color: '#78716c' }}>{p.doneAll}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {list.length === 0
        ? <div className="card"><p className="sub">Henüz kişi yok. Yukarıdan ekle.</p></div>
        : <TeamList members={list} />}
    </>
  );
}
