import { createClient } from '../../lib/supabase/server';
import { num } from '../../lib/ui';
import { updateLastPost } from './actions';

// API ile otomatik senkronu olan platformlar (backend/sync_<platform>.py).
// Bunlarda elle girilen tarihi bir sonraki senkron günceller; Pinterest'te API erişimi
// henüz açık olmadığı için tarih elle girilir ve kalıcıdır.
const OTOMATIK = new Set(['Instagram', 'Facebook', 'TikTok', 'YouTube', 'X', 'LinkedIn']);

export const dynamic = 'force-dynamic';

const PCOLOR = {
  Instagram: '#e1306c', TikTok: '#111', Facebook: '#0866ff',
  X: '#111', Pinterest: '#e60023', YouTube: '#ff0000', LinkedIn: '#0a66c2',
};

// Marka logoları (inline SVG)
const ICONS = {
  Instagram: (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-label="Instagram">
      <defs><linearGradient id="igg" x1="0" y1="1" x2="1" y2="0">
        <stop offset="0" stopColor="#FEDA75" /><stop offset="0.5" stopColor="#D62976" /><stop offset="1" stopColor="#4F5BD5" />
      </linearGradient></defs>
      <rect width="24" height="24" rx="6" fill="url(#igg)" />
      <rect x="6" y="6" width="12" height="12" rx="4" fill="none" stroke="#fff" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="3" fill="none" stroke="#fff" strokeWidth="1.6" />
      <circle cx="16.2" cy="7.8" r="1" fill="#fff" />
    </svg>
  ),
  TikTok: (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-label="TikTok">
      <rect width="24" height="24" rx="6" fill="#000" />
      <path d="M15 6c.3 1.4 1.2 2.4 2.6 2.6v2c-1 0-1.9-.3-2.7-.8v3.9a3.8 3.8 0 11-3.8-3.8c.2 0 .4 0 .6.05v2.1a1.7 1.7 0 101.2 1.6V6z" fill="#fff" />
    </svg>
  ),
  Facebook: (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-label="Facebook">
      <rect width="24" height="24" rx="6" fill="#1877F2" />
      <path d="M13.4 21v-7h2.3l.4-2.8h-2.7V9.4c0-.8.3-1.4 1.5-1.4h1.3V5.5c-.6-.1-1.4-.1-2.2-.1-2.2 0-3.6 1.3-3.6 3.7v2.1H8.2V14h2.4v7z" fill="#fff" />
    </svg>
  ),
  X: (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-label="X">
      <rect width="24" height="24" rx="6" fill="#000" />
      <path d="M7 7l10 10M17 7L7 17" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  ),
  Pinterest: (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-label="Pinterest">
      <rect width="24" height="24" rx="6" fill="#E60023" />
      <text x="12" y="17.5" textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff" fontFamily="Georgia, serif">P</text>
    </svg>
  ),
  YouTube: (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-label="YouTube">
      <rect width="24" height="24" rx="6" fill="#FF0000" />
      <path d="M10 8.3l6 3.7-6 3.7z" fill="#fff" />
    </svg>
  ),
  LinkedIn: (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-label="LinkedIn">
      <rect width="24" height="24" rx="6" fill="#0A66C2" />
      <path d="M7.2 9.8H9.4V17H7.2zM8.3 6.4a1.3 1.3 0 110 2.6 1.3 1.3 0 010-2.6zM10.9 9.8H13v1c.3-.6 1.1-1.2 2.3-1.2 2 0 2.6 1.3 2.6 3.1V17h-2.2v-3.4c0-.8 0-1.9-1.2-1.9s-1.4.9-1.4 1.8V17h-2.1z" fill="#fff" />
    </svg>
  ),
};

// Bugün ile son paylaşım arasındaki gün + duruma göre rozet
function status(lastDate, alertDays) {
  if (!lastDate) return { days: null, label: 'Tarih girilmedi', c: '#a8a29e', bg: '#f5f5f4', msg: 'Son paylaşım tarihini gir → takip başlasın.' };
  const today = new Date();
  const d = new Date(lastDate);
  const days = Math.floor((today - d) / 86400000);
  if (days <= alertDays) return { days, label: 'Aktif', c: '#16a34a', bg: '#f0fdf4', msg: `${days} gün önce paylaşıldı. Tempo iyi.` };
  if (days <= alertDays * 2) return { days, label: 'Dikkat', c: '#d97706', bg: '#fffbeb', msg: `${days} gündür paylaşım yok — hedefin üstüne çıktın.` };
  return { days, label: 'Sessiz!', c: '#dc2626', bg: '#fef2f2', msg: `${days} gündür sessizsin! Bir an önce paylaşım yap.` };
}

const inS = { padding: '6px 9px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13 };

export default async function Sosyal() {
  const supabase = createClient();
  const { data } = await supabase.from('social_accounts').select('*').order('rank', { ascending: true });
  const { data: postData } = await supabase.from('social_posts').select('*').order('views', { ascending: false });
  const { data: evalRow } = await supabase.from('social_evaluation').select('body').single();
  const accs = data || [];
  // Apify X aktörü veri yerine "KaitoEasyAPI / API pricing" uyarısı döndürünce gönderi gibi kaydoluyor — bunları gizle
  const isJunk = (t) => /kaitoeasyapi|api pricing|data returned|a reminder:/i.test(t || '');
  const allPosts = postData || [];
  const posts = allPosts.filter((p) => !isJunk(p.title));
  const ev = evalRow?.body;
  const hasFollows = posts.some((p) => Number(p.follows) > 0);
  // X içerik verisi alınamıyor mu? (çöp satır döndü veya sağlıklı çekimin çok altında — sağlıklı çekim ~12 gönderi)
  const xTracked = accs.some((a) => a.platform === 'X');
  const xValid = posts.filter((p) => p.platform === 'X').length;
  const xBroken = xTracked && (allPosts.some((p) => p.platform === 'X' && isJunk(p.title)) || xValid < 3);
  const alerts = accs.filter((a) => { const s = status(a.last_post_date, a.alert_days); return s.label === 'Sessiz!' || s.label === 'Dikkat'; }).length;

  return (
    <>
      <h1 className="h1">Sosyal medya</h1>
      <p className="sub" style={{ marginBottom: 16 }}>6 platform canlı (Instagram · Facebook · YouTube · TikTok · X · LinkedIn). Paylaşım sıklığı + sessizlik ikazı + içerik etkileşimi ve stratejik değerlendirme.</p>

      {ev && (
        <div className="card" style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>
          <h2 style={{ color: '#166534' }}>💡 Değerlendirme ve tavsiyeler</h2>
          <p style={{ whiteSpace: 'pre-line', fontSize: 13.5, color: '#166534', lineHeight: 1.7, margin: 0 }}>{ev}</p>
        </div>
      )}

      <div className="metrics">
        <div className="mc"><p className="l">Takip edilen hesap</p><p className="v">{accs.length}</p></div>
        <div className="mc"><p className="l">İkaz gereken</p><p className="v" style={{ color: alerts ? '#dc2626' : '#16a34a' }}>{alerts}</p></div>
      </div>

      <div className="card">
        <h2>Hesaplar ve paylaşım durumu</h2>
        {accs.map((a) => {
          const s = status(a.last_post_date, a.alert_days);
          return (
            <div key={a.id} style={{ padding: '12px 0', borderBottom: '1px solid #f5f5f4' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                {ICONS[a.platform] || <span style={{ width: 9, height: 9, borderRadius: 3, background: PCOLOR[a.platform] || '#888' }} />}
                <a href={a.url} target="_blank" rel="noreferrer" style={{ fontWeight: 600, fontSize: 14, color: '#1c1917', textDecoration: 'none' }}>{a.platform}</a>
                <span style={{ fontSize: 12, color: '#a8a29e' }}>{a.handle}</span>
                <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: s.bg, color: s.c }}>{s.label}</span>
                {a.followers && <span style={{ fontSize: 11, color: '#16a34a', fontWeight: 500 }}>{a.followers}</span>}
                <span style={{ marginLeft: 'auto', fontSize: 12, color: '#78716c' }}>Hedef: {a.ideal_frequency}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 7 }}>
                <span style={{ fontSize: 13, color: s.c }}>{s.msg}</span>
                <span style={{ marginLeft: 'auto', fontSize: 12, color: '#78716c' }}>
                  Son paylaşım: <b style={{ color: '#1c1917' }}>{a.last_post_date || 'bağlı değil'}</b>
                </span>
              </div>
              {/* Son paylaşım tarihini elle gir. API ile bağlı platformlarda bir sonraki
                  senkron bu değeri günceller; Pinterest gibi bağlı olmayanlarda kalıcıdır. */}
              <form action={updateLastPost} style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
                <input type="hidden" name="id" value={a.id} />
                <span style={{ fontSize: 11.5, color: '#a8a29e' }}>
                  {OTOMATIK.has(a.platform) ? 'Elle düzelt:' : 'Son paylaşım tarihini gir:'}
                </span>
                <input type="date" name="date" defaultValue={a.last_post_date || ''} required
                  style={{ padding: '4px 7px', borderRadius: 6, border: '1px solid #e7e5e4', fontSize: 12 }} />
                <button type="submit"
                  style={{ padding: '4px 11px', borderRadius: 6, border: 'none', background: OTOMATIK.has(a.platform) ? '#e7e5e4' : '#2563eb', color: OTOMATIK.has(a.platform) ? '#57534e' : '#fff', fontSize: 12, fontWeight: 500, cursor: 'pointer' }}>
                  Kaydet
                </button>
                {OTOMATIK.has(a.platform) && (
                  <span style={{ fontSize: 11, color: '#a8a29e' }}>(otomatik senkron bunu günceller)</span>
                )}
              </form>
            </div>
          );
        })}
      </div>

      {posts.length > 0 && (
        <div className="card">
          <h2>En çok etkileşim alan içerikler</h2>
          <p className="sub" style={{ margin: '0 0 8px' }}>YouTube + TikTok + Instagram + Facebook · canlı · görüntülenme/erişime göre sıralı. <b>İçeriğe tıkla → aç.</b></p>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={{ fontWeight: 400, padding: '4px 0' }}>İçerik</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Görüntülenme</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Beğeni</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Yorum</th>
              {hasFollows && <th style={{ fontWeight: 400, textAlign: 'right' }}>Takip</th>}
            </tr></thead>
            <tbody>
              {posts.map((p) => (
                <tr key={p.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '7px 0' }}>
                    <span style={{ fontSize: 10, fontWeight: 600, color: '#fff', background: PCOLOR[p.platform] || '#888', borderRadius: 4, padding: '1px 5px', marginRight: 6, whiteSpace: 'nowrap' }}>{p.platform}</span>
                    {p.url
                      ? <a href={p.url} target="_blank" rel="noreferrer" style={{ color: '#2563eb', textDecoration: 'none' }}>{p.title}</a>
                      : p.title}
                    <span style={{ color: '#a8a29e', fontSize: 11 }}> · {p.published_date}</span>
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 500 }}>{num(p.views)}</td>
                  <td style={{ textAlign: 'right' }}>{num(p.likes)}</td>
                  <td style={{ textAlign: 'right' }}>{num(p.comments)}</td>
                  {hasFollows && <td style={{ textAlign: 'right', color: Number(p.follows) > 0 ? '#16a34a' : '#a8a29e' }}>{Number(p.follows) > 0 ? '+' + num(p.follows) : '—'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {xBroken && (
        <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
          <p style={{ margin: 0, fontSize: 13, color: '#92400e' }}>
            ⚠ <b>X (Twitter):</b> İçerik verisi alınamıyor — Apify X aktörü (KaitoEasyAPI) erişim/limit nedeniyle gönderi döndürmüyor. Hesap takibi ve paylaşım sıklığı aktif; yalnızca içerik metrikleri (görüntülenme/beğeni) gelmiyor.
          </p>
        </div>
      )}

      <div className="card" style={{ background: '#fafaf9' }}>
        <h2>Diğer platformların etkileşimi · bağlantı gerekiyor</h2>
        <p className="sub" style={{ margin: 0 }}>YouTube ✓, TikTok ✓, Instagram ✓ ve Facebook ✓ canlı. Kalan tek bağlantı: Pinterest (Pinterest API onayı bekliyor).</p>
      </div>
    </>
  );
}
