'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../lib/supabase/client';

export default function LogoutButton({ email }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function logout() {
    setBusy(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <div style={{ marginTop: 14, borderTop: '1px solid #e7e5e4', paddingTop: 12 }}>
      {email && <p style={{ margin: '0 0 6px', fontSize: 11.5, color: '#a8a29e', wordBreak: 'break-all' }}>{email}</p>}
      <button onClick={logout} disabled={busy}
        style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', color: '#dc2626', fontSize: 13, fontWeight: 500, cursor: busy ? 'wait' : 'pointer' }}>
        {busy ? 'Çıkılıyor…' : '⎋ Çıkış yap'}
      </button>
    </div>
  );
}
