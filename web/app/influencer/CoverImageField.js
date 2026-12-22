'use client';
import { useState } from 'react';

// Proje formu "Kapak görseli": adres yazılabilir ya da bilgisayardan yüklenir
// (panelin ortak görsel deposu product-images; herkese açık adres döner). Form alanı adı: cover_image.

const inp = { width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #e7e5e4', fontSize: 13.5, fontFamily: 'inherit', background: '#fff', boxSizing: 'border-box' };
const btn = { padding: '7px 13px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: '#1c1917', whiteSpace: 'nowrap' };
const looksLikeImage = (u) => /\.(jpe?g|png|gif|webp|avif)(\?|$)/i.test(u) || /\/storage\/v1\/object\/public\//.test(u) || /cdn\.shopify\.com/.test(u);

export default function CoverImageField({ initial = '' }) {
  const [url, setUrl] = useState(initial || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [broken, setBroken] = useState(false);

  const upload = async (file) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|gif|webp)$/.test(file.type)) { setErr('Yalnız JPG, PNG, GIF ya da WebP yüklenebilir.'); return; }
    if (file.size > 5 * 1024 * 1024) { setErr('Görsel 5 MB’den küçük olmalı.'); return; }
    setBusy(true); setErr('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = await fetch('/api/trendyol/upload-image', { method: 'POST', body: fd });
      const d = await r.json();
      if (d.url) { setUrl(d.url); setBroken(false); } else setErr(d.error || 'Yüklenemedi');
    } catch (e) { setErr(String(e.message || e)); }
    setBusy(false);
  };

  const v = url.trim();
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input name="cover_image" type="url" value={url} onChange={(e) => { setUrl(e.target.value); setErr(''); setBroken(false); }}
          placeholder="https://… görsel adresi ya da sağdan yükle" disabled={busy} style={{ ...inp, flex: '1 1 300px', width: 'auto' }} />
        <label style={{ ...btn, opacity: busy ? 0.5 : 1 }}>
          {busy ? 'Yükleniyor…' : 'Bilgisayardan yükle'}
          <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" disabled={busy} style={{ display: 'none' }}
            onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {v && <button type="button" onClick={() => { setUrl(''); setErr(''); }} disabled={busy} style={btn}>Kaldır</button>}
      </div>
      {err && <span style={{ fontWeight: 400, fontSize: 12.5, color: '#b91c1c' }}>{err}</span>}
      {v && !broken && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={v} alt="Kapak önizlemesi" onError={() => setBroken(true)}
          style={{ maxWidth: 320, width: '100%', aspectRatio: '1200 / 630', objectFit: 'cover', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fafaf9' }} />
      )}
      {v && broken && (
        <span style={{ fontWeight: 400, fontSize: 12.5, color: '#b45309' }}>
          Bu adres bir görsel açmıyor{looksLikeImage(v) ? '' : ' (bir sayfa adresine benziyor)'}. Görseli bilgisayardan yükle ya da doğrudan görsel adresini yapıştır.
        </span>
      )}
      <span style={{ fontWeight: 400, fontSize: 12, color: '#78716c' }}>Portalda proje kartında ve duyuru e-postasında kullanılabilir. Yatay görsel önerilir (ör. 1200×630).</span>
    </div>
  );
}
