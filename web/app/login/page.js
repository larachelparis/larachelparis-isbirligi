'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';
import BrandLogo from '../BrandLogo';
import { BRAND, INFLUENCER_ONLY } from '../../lib/brand';

export default function Login() {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    setErr('');
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
    if (error) {
      setErr('Giriş başarısız. E-posta veya şifre hatalı.');
      setLoading(false);
      return;
    }
    router.push('/');
    router.refresh();
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fafaf9' }}>
      <form onSubmit={submit} style={{ background: '#fff', border: '1px solid #e7e5e4', borderRadius: 12, padding: 28, width: 340 }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
          <BrandLogo maxHeight={56} maxWidth={240} />
        </div>
        {INFLUENCER_ONLY
          ? <p style={{ fontSize: 17, fontWeight: 600, margin: '0 0 4px', textAlign: 'center' }}>{BRAND.name} <span style={{ color: '#2563eb' }}>iş birliği</span> yönetimi</p>
          : <p style={{ fontSize: 17, fontWeight: 600, margin: '0 0 4px', textAlign: 'center' }}>Dijital <span style={{ color: '#2563eb' }}>Pazarlama</span> Asistanı</p>}
        <p style={{ fontSize: 13, color: '#78716c', margin: '0 0 18px', textAlign: 'center' }}>Giriş yapın</p>
        <input type="email" placeholder="E-posta" value={email} onChange={(e) => setEmail(e.target.value)} required
          style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #e7e5e4', marginBottom: 10, fontSize: 14 }} />
        <input type="password" placeholder="Şifre" value={pw} onChange={(e) => setPw(e.target.value)} required
          style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #e7e5e4', marginBottom: 14, fontSize: 14 }} />
        {err && <p style={{ color: '#dc2626', fontSize: 13, margin: '0 0 12px' }}>{err}</p>}
        <button type="submit" disabled={loading}
          style={{ width: '100%', padding: '11px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>
          {loading ? 'Giriş yapılıyor...' : 'Giriş yap'}
        </button>
      </form>
    </div>
  );
}
