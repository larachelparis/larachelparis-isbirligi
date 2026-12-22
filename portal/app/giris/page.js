'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../lib/supabase/client';
import { BRAND } from '../../lib/brand';

const GOOGLE = process.env.NEXT_PUBLIC_GOOGLE_LOGIN === '1';

export default function Giris() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const callback = () => `${window.location.origin}/auth/callback`;

  async function sendCode(e) {
    e.preventDefault();
    setBusy(true); setError('');
    const { error } = await createClient().auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: callback() },
    });
    setBusy(false);
    if (error) return setError(error.message);
    setStep('code');
  }

  async function verify(e) {
    e.preventDefault();
    setBusy(true); setError('');
    const { error } = await createClient().auth.verifyOtp({
      email: email.trim().toLowerCase(), token: code.trim(), type: 'email',
    });
    setBusy(false);
    if (error) return setError('Kod hatalı ya da süresi dolmuş. Yeniden deneyin.');
    router.replace('/');
    router.refresh();
  }

  async function google() {
    setError('');
    const { error } = await createClient().auth.signInWithOAuth({
      provider: 'google', options: { redirectTo: callback() },
    });
    if (error) setError(error.message);
  }

  if (BRAND.key === 'larachel') {
    return (
      <main className="lr-auth">
        <section className="lr-visual" aria-label={BRAND.name}>
          <img className="lr-photo" src="/larachel-giris.jpg" alt="" />
          <div className="lr-veil" aria-hidden="true" />
          <img className="lr-logo" src={BRAND.logo} alt={BRAND.name} width={BRAND.logoW} height={BRAND.logoH} />
          <div className="lr-copy">
            <span className="lr-eyebrow">İçerik üreticisi programı</span>
            <h1>Bakımını anlat,<br /><em>ışıltını paylaş.</em></h1>
            <p>Saç ve cilt bakımını içtenlikle anlatan üreticilerle çalışıyoruz.</p>
          </div>
        </section>

        <section className="lr-panel" aria-labelledby="giris-baslik">
          <div className="lr-card">
            <span className="lr-kicker">La Rachel Paris · İş birliği</span>
            <h2 id="giris-baslik">Hoş geldin</h2>
            <p className="muted">E-posta adresini yaz, sana tek kullanımlık bir giriş kodu gönderelim. Şifre gerekmez.</p>
              {step === 'email' ? (
                <form className="form" onSubmit={sendCode}>
                  <label className="field">
                    <span>E-posta</span>
                    <input type="email" required autoComplete="email" inputMode="email"
                      value={email} onChange={(e) => setEmail(e.target.value)} />
                  </label>
                  {error && <p className="msg err" role="alert">{error}</p>}
                  <button className="btn" disabled={busy}>{busy ? 'Gönderiliyor…' : 'Giriş kodu gönder'}</button>
                  {GOOGLE && <button type="button" className="btn ghost" onClick={google}>Google ile giriş yap</button>}
                </form>
              ) : (
                <form className="form" onSubmit={verify}>
                  <p className="msg ok">{email} adresine bir giriş e-postası gönderdik. İçindeki kodu gir ya da bağlantıya tıkla.</p>
                  <label className="field">
                    <span>Giriş kodu</span>
                    <input className="code-input" required inputMode="numeric" autoComplete="one-time-code" maxLength={8} autoFocus
                      value={code} onChange={(e) => setCode(e.target.value)} />
                  </label>
                  {error && <p className="msg err" role="alert">{error}</p>}
                  <button className="btn" disabled={busy}>{busy ? 'Kontrol ediliyor…' : 'Giriş yap'}</button>
                  <button type="button" className="link" onClick={() => { setStep('email'); setCode(''); setError(''); }}>
                    Farklı bir e-posta kullan
                  </button>
                </form>
              )}

              <p className="small muted" style={{ marginTop: 24 }}>
                Giriş yaparak <Link href="/aydinlatma">aydınlatma metnini</Link> okuduğunu kabul edersin.
              </p>
          </div>
          <ol className="lr-steps" aria-label="Nasıl çalışır">
            <li><i>I</i><span><b>Projeye başvur</b>Sana uyan iş birliğini seç.</span></li>
            <li><i>II</i><span><b>Ürün kapında</b>Onaydan sonra kargoya veririz.</span></li>
            <li><i>III</i><span><b>İçeriğini paylaş</b>Brief’e göre üret, bizimle paylaş.</span></li>
          </ol>
        </section>
      </main>
    );
  }

  return (
    <main className="auth">
      <header className="auth-brand">
        <img src={BRAND.logo} alt={BRAND.name} width={Math.round(BRAND.logoW*1.34)} height={Math.round(BRAND.logoH*1.34)} />
        <h1>Ürünü dene, içeriğini üret.</h1>
        <span className="motto">içerik üreticisi iş birliği</span>
      </header>

      <section className="auth-form" aria-labelledby="giris-baslik">
        <div>
      <h2 id="giris-baslik">Giriş yap</h2>
      <p className="muted">E-posta adresini yaz, sana tek kullanımlık bir giriş kodu gönderelim. Şifre gerekmez.</p>

      {step === 'email' ? (
        <form className="form" onSubmit={sendCode}>
          <label className="field">
            <span>E-posta</span>
            <input type="email" required autoComplete="email" inputMode="email"
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {error && <p className="msg err" role="alert">{error}</p>}
          <button className="btn" disabled={busy}>{busy ? 'Gönderiliyor…' : 'Giriş kodu gönder'}</button>
          {GOOGLE && <button type="button" className="btn ghost" onClick={google}>Google ile giriş yap</button>}
        </form>
      ) : (
        <form className="form" onSubmit={verify}>
          <p className="msg ok">{email} adresine bir giriş e-postası gönderdik. İçindeki kodu gir ya da bağlantıya tıkla.</p>
          <label className="field">
            <span>Giriş kodu</span>
            <input className="code-input" required inputMode="numeric" autoComplete="one-time-code" maxLength={8} autoFocus
              value={code} onChange={(e) => setCode(e.target.value)} />
          </label>
          {error && <p className="msg err" role="alert">{error}</p>}
          <button className="btn" disabled={busy}>{busy ? 'Kontrol ediliyor…' : 'Giriş yap'}</button>
          <button type="button" className="link" onClick={() => { setStep('email'); setCode(''); setError(''); }}>
            Farklı bir e-posta kullan
          </button>
        </form>
      )}

      <p className="small muted" style={{ marginTop: 24 }}>
        Giriş yaparak <Link href="/aydinlatma">aydınlatma metnini</Link> okuduğunu kabul edersin.
      </p>
        </div>
      </section>

      <section className="auth-steps" aria-label="Nasıl çalışır">
        <ol className="steps">
          <li><span><b>Projeye başvur</b>Açık projeleri incele, sana uyanı seç.</span></li>
          <li><span><b>Ürün adresine gelsin</b>Başvurun onaylanınca ürünü kargoya veririz.</span></li>
          <li><span><b>İçeriğini paylaş</b>Brief’e göre üret, bizimle paylaş.</span></li>
        </ol>
      </section>
    </main>
  );
}
