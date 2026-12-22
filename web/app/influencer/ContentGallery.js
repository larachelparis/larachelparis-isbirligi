'use client';
import { useState } from 'react';
import { addInfluencerContent, deleteInfluencerContent, setInfluencerDriveFolder } from '../actions';
import SaveButton from '../SaveButton';

const sIn = { padding: '5px 8px', borderRadius: 6, border: '1px solid #e7e5e4', fontSize: 12 };

const TYPE = {
  video: { ad: 'Video', ikon: '🎬', bg: '#eff6ff', c: '#2563eb' },
  gorsel: { ad: 'Görsel', ikon: '🖼', bg: '#f0fdf4', c: '#16a34a' },
  klasor: { ad: 'Klasör', ikon: '📁', bg: '#fffbeb', c: '#d97706' },
};

function platformAdi(url) {
  const u = (url || '').toLowerCase();
  if (u.includes('instagram.com')) return 'Instagram';
  if (u.includes('tiktok.com')) return 'TikTok';
  if (u.includes('youtu')) return 'YouTube';
  if (u.includes('drive.google') || u.includes('docs.google')) return 'Google Drive';
  return null;
}
const dfmt = (s) => { if (!s) return null; const d = new Date(s); return isNaN(d) ? null : `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`; };

// Kart başına "İçerikler" butonu + tek ekran modal (geçmiş video/görsel arşivi — talep: Kübra)
export default function ContentGallery({ influencer, contents = [] }) {
  const [open, setOpen] = useState(false);
  const [editDrive, setEditDrive] = useState(false);
  const i = influencer;
  const n = contents.length;

  return (
    <>
      <button onClick={() => setOpen(true)} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 10px', borderRadius: 12, border: '1px solid #e7e5e4', background: n || i.drive_folder_url ? '#eff6ff' : '#fff', color: n || i.drive_folder_url ? '#2563eb' : '#78716c', fontSize: 11.5, cursor: 'pointer', fontWeight: 600 }}>
        🎬 İçerikler{n ? ` (${n})` : ''}
      </button>

      {open && (
        <div onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(28,25,23,0.45)', zIndex: 60, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '5vh 14px' }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 620, maxHeight: '88vh', overflowY: 'auto', padding: '18px 20px', boxShadow: '0 10px 40px rgba(0,0,0,0.18)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
              <h2 style={{ margin: 0, fontSize: 17 }}>{i.full_name || '—'} · geçmiş içerikler</h2>
              <button onClick={() => setOpen(false)} style={{ marginLeft: 'auto', border: 'none', background: '#f5f5f4', borderRadius: 8, padding: '4px 10px', cursor: 'pointer', fontSize: 13 }}>✕ Kapat</button>
            </div>
            <p className="sub" style={{ margin: '0 0 12px' }}>Bu kişiyle yapılan tüm video ve görsel içerikler tek ekranda. Linkler yeni sekmede açılır.</p>

            {/* Drive klasörü */}
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '9px 12px', marginBottom: 12 }}>
              {i.drive_folder_url && !editDrive ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <a href={i.drive_folder_url} target="_blank" rel="noreferrer" style={{ fontWeight: 600, color: '#b45309', fontSize: 13.5 }}>📁 Drive klasörünü aç →</a>
                  <button onClick={() => setEditDrive(true)} style={{ marginLeft: 'auto', border: 'none', background: 'none', color: '#a8a29e', fontSize: 11.5, cursor: 'pointer', textDecoration: 'underline' }}>değiştir</button>
                </div>
              ) : (
                <form action={setInfluencerDriveFolder} onSubmit={() => setEditDrive(false)} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input type="hidden" name="id" value={i.id} />
                  <input type="url" name="drive_folder_url" defaultValue={i.drive_folder_url || ''} placeholder="https://drive.google.com/... (klasör linki)" style={{ ...sIn, flex: 1, minWidth: 200 }} />
                  <SaveButton saved="Kaydedildi ✓" style={{ padding: '5px 12px', borderRadius: 6, border: 'none', background: '#d97706', color: '#fff', fontSize: 12, cursor: 'pointer' }}>Klasörü kaydet</SaveButton>
                </form>
              )}
            </div>

            {/* İçerik listesi */}
            {contents.length === 0 && <p className="sub" style={{ margin: '0 0 10px' }}>Henüz içerik linki eklenmemiş.</p>}
            {contents.map((c) => {
              const t = TYPE[c.content_type] || TYPE.video;
              const plat = platformAdi(c.url);
              return (
                <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '8px 2px', borderBottom: '1px solid #f5f5f4' }}>
                  <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 8, background: t.bg, color: t.c, whiteSpace: 'nowrap' }}>{t.ikon} {t.ad}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <a href={c.url} target="_blank" rel="noreferrer" style={{ color: '#2563eb', fontSize: 13.5, fontWeight: 500, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {c.title || c.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)}
                    </a>
                    <span style={{ fontSize: 11.5, color: '#a8a29e' }}>{[plat, dfmt(c.content_date)].filter(Boolean).join(' · ')}</span>
                  </div>
                  <form action={deleteInfluencerContent} onSubmit={(e) => { if (!confirm('Bu içerik linki silinsin mi?')) e.preventDefault(); }}>
                    <input type="hidden" name="content_id" value={c.id} />
                    <button type="submit" title="Sil" style={{ padding: '2px 7px', borderRadius: 5, border: '1px solid #fecaca', background: '#fff', color: '#dc2626', fontSize: 11, cursor: 'pointer' }}>🗑</button>
                  </form>
                </div>
              );
            })}

            {/* Yeni içerik ekleme */}
            <form key={`addcontent-${contents.length}`} action={addInfluencerContent} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 12, background: '#fafaf9', borderRadius: 10, padding: '9px 10px' }}>
              <input type="hidden" name="id" value={i.id} />
              <select name="content_type" style={sIn}>
                <option value="video">🎬 Video</option>
                <option value="gorsel">🖼 Görsel</option>
                <option value="klasor">📁 Klasör</option>
              </select>
              <input type="url" name="url" required placeholder="İçerik linki (IG/TikTok/YouTube/Drive)" style={{ ...sIn, flex: 1, minWidth: 170 }} />
              <input type="text" name="title" placeholder="Başlık (ops.)" style={{ ...sIn, width: 130 }} />
              <input type="date" name="content_date" style={sIn} />
              <SaveButton saved="Eklendi ✓" style={{ padding: '5px 12px', borderRadius: 6, border: 'none', background: '#2563eb', color: '#fff', fontSize: 12, cursor: 'pointer' }}>+ Ekle</SaveButton>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
