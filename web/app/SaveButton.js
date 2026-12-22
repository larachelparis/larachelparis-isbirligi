'use client';
import { useFormStatus } from 'react-dom';
import { useEffect, useRef, useState } from 'react';

// Sunucu-aksiyon formu içinde kullan. Gönderilirken "Kaydediliyor…" + gri/pasif,
// bitince "Kaydedildi ✓" (yeşil) olarak KALIR; formda bir alan değişirse "Kaydet"e döner.
export default function SaveButton({ children = 'Kaydet', saved = 'Kaydedildi ✓', style = {} }) {
  const { pending } = useFormStatus();
  const [ok, setOk] = useState(false);
  const wasPending = useRef(false);
  const btnRef = useRef(null);

  useEffect(() => {
    if (wasPending.current && !pending) setOk(true);
    wasPending.current = pending;
  }, [pending]);

  // form içindeki herhangi bir değişiklik "Kaydedildi"yi sıfırlar
  useEffect(() => {
    const form = btnRef.current?.form;
    if (!form) return;
    const reset = () => setOk(false);
    form.addEventListener('input', reset);
    form.addEventListener('change', reset);
    return () => { form.removeEventListener('input', reset); form.removeEventListener('change', reset); };
  }, []);

  const st = pending
    ? { ...style, background: '#e7e5e4', color: '#a8a29e', borderColor: '#e7e5e4', cursor: 'wait' }
    : ok
      ? { ...style, background: '#16a34a', color: '#fff', borderColor: '#16a34a', cursor: 'default' }
      : style;

  return <button ref={btnRef} type="submit" disabled={pending} style={st}>{pending ? 'Kaydediliyor…' : ok ? saved : children}</button>;
}
