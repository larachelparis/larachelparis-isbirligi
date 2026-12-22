'use client';
import { useState, useRef, useEffect } from 'react';
import { PANEL_LOGO } from '../lib/brand';

// Firma logosu: web/public/logo.png varsa onu gösterir; yoksa (yeni firma kopyasında
// olduğu gibi) FIRM_NAME ayarını metin olarak basar — kırık resim ikonu görünmez.
export default function BrandLogo({ name = '', maxHeight = 104, maxWidth = '100%' }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef(null);
  // error olayı hydration'dan önce ateşlenmiş olabilir — mount'ta da kontrol et
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);
  if (failed) {
    return name
      ? <span style={{ fontSize: 21, fontWeight: 700, letterSpacing: -0.3, color: '#1c1917' }}>{name}</span>
      : null;
  }
  return (
    <img ref={ref} src={PANEL_LOGO} alt={name || 'logo'} onError={() => setFailed(true)}
      style={{ maxHeight, maxWidth, objectFit: 'contain' }} />
  );
}
