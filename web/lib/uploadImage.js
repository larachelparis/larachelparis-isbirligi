'use client';
// Panel görsel yükleme: büyük görseli tarayıcıda küçültüp /api/trendyol/upload-image'e gönderir.
// Vercel sunucu fonksiyonları ~4.5 MB'tan büyük isteği "Request Entity Too Large" ile reddeder;
// bu yüzden 1 MB üstü JPG/PNG/WebP en fazla 2000 px'e indirilip JPEG yapılır (GIF olduğu gibi kalır).

const MAX_SIDE = 2000;

async function shrink(file) {
  if (file.type === 'image/gif' || file.size <= 1024 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
    if (!blob) return file;
    return new File([blob], (file.name || 'gorsel').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

// { url } ya da { error } döner; sunucu JSON dışı yanıt verse de anlaşılır bir hata çıkar.
export async function uploadPanelImage(file) {
  const f = await shrink(file);
  if (f.size > 4 * 1024 * 1024) return { error: 'Görsel çok büyük (4 MB üstü). Daha küçük bir görsel seçin.' };
  const fd = new FormData();
  fd.append('file', f);
  const r = await fetch('/api/trendyol/upload-image', { method: 'POST', body: fd });
  const text = await r.text();
  try { return JSON.parse(text); } catch {
    if (r.status === 413) return { error: 'Görsel çok büyük. Daha küçük bir görsel seçin.' };
    return { error: `Yüklenemedi (HTTP ${r.status}).` };
  }
}
