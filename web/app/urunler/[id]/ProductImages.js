'use client';
import { useState, useEffect } from 'react';

const thumb = { width: 60, height: 60, objectFit: 'cover', borderRadius: 8, border: '1px solid #e7e5e4' };

export default function ProductImages({ barcode, title }) {
  const [cur, setCur] = useState(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [newUrls, setNewUrls] = useState([]);
  const [op, setOp] = useState('add');
  const [uploading, setUploading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!barcode) { setLoading(false); setErr('Barkod yok'); return; }
    fetch(`/api/trendyol/product-images?barcode=${encodeURIComponent(barcode)}`)
      .then((r) => r.json()).then((d) => { if (d.error) setErr(d.error); else setCur(d); setLoading(false); })
      .catch((e) => { setErr(String(e.message || e)); setLoading(false); });
  }, [barcode]);

  async function onFiles(e) {
    const files = [...e.target.files]; e.target.value = '';
    if (!files.length) return;
    setUploading(true); setErr('');
    for (const f of files) {
      const fd = new FormData(); fd.append('file', f);
      try {
        const r = await fetch('/api/trendyol/upload-image', { method: 'POST', body: fd });
        const d = await r.json();
        if (d.error) setErr(d.error); else setNewUrls((u) => [...u, d.url]);
      } catch (e) { setErr(String(e.message || e)); }
    }
    setUploading(false);
  }

  const finalImages = op === 'replace' ? newUrls : [...(cur?.images || []), ...newUrls];
  const tooMany = finalImages.length > 8;

  async function apply() {
    if (!confirm(`Bu listingin görselleri Trendyol'da CANLI ${op === 'replace' ? 'TAMAMEN DEĞİŞECEK' : 'güncellenecek'} (${finalImages.length} görsel). Onaylıyor musun?`)) return;
    setApplying(true); setErr('');
    try {
      const r = await fetch('/api/trendyol/images-apply', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ contentId: cur.contentId, images: finalImages, barcode, title, before: cur.images }) });
      const d = await r.json();
      if (d.error) setErr(d.error); else setDone(true);
    } catch (e) { setErr(String(e.message || e)); }
    setApplying(false);
  }

  return (
    <div className="card">
      <h2>Trendyol görselleri</h2>
      {loading && <p className="sub" style={{ margin: 0 }}>Trendyol'dan görseller alınıyor…</p>}
      {err && <p style={{ color: '#dc2626', fontSize: 13, margin: '4px 0' }}>⚠ {err}</p>}
      {done && <p style={{ color: '#16a34a', fontSize: 13.5, fontWeight: 500, margin: '4px 0' }}>✓ Görseller Trendyol'a gönderildi — birkaç dakikada yansır.</p>}

      {cur && !done && (
        <>
          <p className="sub" style={{ margin: '0 0 6px' }}>Mevcut görseller ({cur.images.length}){cur.locked ? ' · 🔒 ürün kilitli' : ''}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            {cur.images.map((u, i) => <img key={i} src={u} alt="" style={thumb} />)}
            {cur.images.length === 0 && <span className="sub">Görsel yok</span>}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
            <label style={{ padding: '7px 13px', borderRadius: 8, border: '1px dashed #c4c0bb', fontSize: 13, cursor: 'pointer', color: '#2563eb', background: '#fff' }}>
              {uploading ? 'Yükleniyor…' : '📎 Resim ekle (yükle)'}
              <input type="file" accept="image/*" multiple onChange={onFiles} disabled={uploading} style={{ display: 'none' }} />
            </label>
            <label style={{ fontSize: 13, color: '#57534e' }}><input type="radio" checked={op === 'add'} onChange={() => setOp('add')} /> Mevcuda ekle</label>
            <label style={{ fontSize: 13, color: '#57534e' }}><input type="radio" checked={op === 'replace'} onChange={() => setOp('replace')} /> Tamamen değiştir</label>
          </div>

          {newUrls.length > 0 && (
            <>
              <p className="sub" style={{ margin: '0 0 6px' }}>Yüklenen yeni görseller</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                {newUrls.map((u, i) => (
                  <div key={i} style={{ position: 'relative' }}>
                    <img src={u} alt="" style={thumb} />
                    <button onClick={() => setNewUrls((x) => x.filter((_, j) => j !== i))}
                      style={{ position: 'absolute', top: -6, right: -6, width: 18, height: 18, borderRadius: 9, border: 'none', background: '#dc2626', color: '#fff', fontSize: 11, cursor: 'pointer', lineHeight: 1 }}>×</button>
                  </div>
                ))}
              </div>
              <div style={{ background: '#fff7ed', borderRadius: 8, padding: 10, fontSize: 13, marginBottom: 10 }}>
                Sonuç: <b>{finalImages.length} görsel</b> {op === 'replace' ? '(eski görseller silinip yenileri konur)' : '(eskiye eklenir)'}.
                {tooMany && <span style={{ color: '#dc2626' }}> · Trendyol en fazla 8 görsel — fazlasını çıkar.</span>}
              </div>
              <button onClick={apply} disabled={applying || tooMany || cur.locked || finalImages.length === 0}
                style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: applying || tooMany || cur.locked ? '#a8a29e' : '#ea580c', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                {applying ? 'Uygulanıyor…' : '🚀 Onayla ve Trendyol\'a uygula'}
              </button>
            </>
          )}
          <p className="sub" style={{ margin: '10px 0 0', fontSize: 11 }}>Sadece görseller değişir (başlık/fiyat/özellik korunur). Değişiklik onayınla canlıya gider, before/after loglanır.</p>
        </>
      )}
    </div>
  );
}
