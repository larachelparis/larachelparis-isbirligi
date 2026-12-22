'use client';
import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';
import { GROUPS, buildEnvFile, buildVercelList } from '../../lib/settingsCatalog';

const inputStyle = { width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #e7e5e4', fontSize: 13.5, fontFamily: 'inherit' };
const btnPrimary = { padding: '10px 16px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const btnGhost = { padding: '8px 14px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', color: '#44403c', fontSize: 13, fontWeight: 500, cursor: 'pointer' };

function Field({ f, value, onChange, revealed, toggleReveal }) {
  const isSecret = !!f.secret;
  return (
    <div style={{ marginBottom: 10 }}>
      <label style={{ display: 'block', fontSize: 12.5, fontWeight: 500, color: '#57534e', marginBottom: 4 }}>
        {f.label}
        {isSecret && <span style={{ marginLeft: 6, fontSize: 10.5, color: '#d97706', fontWeight: 600 }}>SIR</span>}
      </label>
      <div style={{ display: 'flex', gap: 6 }}>
        <input
          type={isSecret && !revealed ? 'password' : 'text'}
          value={value || ''}
          placeholder={f.placeholder || ''}
          onChange={(e) => onChange(f.key, e.target.value)}
          autoComplete="off"
          style={{ ...inputStyle, flex: 1 }}
        />
        {isSecret && (
          <button type="button" onClick={() => toggleReveal(f.key)} title={revealed ? 'Gizle' : 'Göster'}
            style={{ ...btnGhost, padding: '6px 10px', fontSize: 12 }}>
            {revealed ? 'Gizle' : 'Göster'}
          </button>
        )}
      </div>
      {f.help && <p style={{ margin: '3px 0 0', fontSize: 11.5, color: '#a8a29e' }}>{f.help}</p>}
    </div>
  );
}

export default function Ayarlar() {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  // Entegrasyon ayarları
  const [values, setValues] = useState({});
  const [initial, setInitial] = useState({});
  const [reveal, setReveal] = useState({});
  const [open, setOpen] = useState({ firma: true });
  const [settingsMsg, setSettingsMsg] = useState('');
  const [settingsErr, setSettingsErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [showEnv, setShowEnv] = useState(false);

  useEffect(() => {
    const s = createClient();
    s.auth.getUser().then(({ data }) => setEmail(data.user?.email || ''));
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d) => {
        if (d.error) { setSettingsErr(d.error.includes('does not exist') ? 'integration_settings tablosu yok — db/migrations/0025_integration_settings.sql çalıştırın.' : d.error); }
        setValues(d.values || {});
        setInitial(d.values || {});
        setLoaded(true);
      })
      .catch(() => { setSettingsErr('Ayarlar yüklenemedi.'); setLoaded(true); });
  }, []);

  const dirty = useMemo(() => {
    const keys = new Set([...Object.keys(values), ...Object.keys(initial)]);
    return [...keys].some((k) => (values[k] || '') !== (initial[k] || ''));
  }, [values, initial]);

  const filledCount = (g) => g.fields.filter((f) => (values[f.key] || '').trim()).length;

  function onChange(key, v) { setValues((prev) => ({ ...prev, [key]: v })); setSettingsMsg(''); }
  function toggleReveal(key) { setReveal((p) => ({ ...p, [key]: !p[key] })); }

  async function saveSettings() {
    setSaving(true); setSettingsMsg(''); setSettingsErr('');
    const changed = {};
    const keys = new Set([...Object.keys(values), ...Object.keys(initial)]);
    for (const k of keys) if ((values[k] || '') !== (initial[k] || '')) changed[k] = values[k] || '';
    const res = await fetch('/api/settings', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ values: changed }),
    });
    const d = await res.json();
    setSaving(false);
    if (!res.ok) { setSettingsErr('Kaydedilemedi: ' + (d.error || res.status)); return; }
    setInitial({ ...values });
    setSettingsMsg('Ayarlar kaydedildi.');
  }

  const envText = useMemo(() => buildEnvFile(values), [values]);
  const vercelList = useMemo(() => buildVercelList(values), [values]);

  function downloadEnv() {
    const blob = new Blob([envText], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '.env';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); setSettingsMsg('Panoya kopyalandı.'); }
    catch { setSettingsErr('Kopyalanamadı — metni elle seçin.'); }
  }

  async function changePw(e) {
    e.preventDefault();
    setMsg(''); setErr('');
    if (pw.length < 6) { setErr('Şifre en az 6 karakter olmalı.'); return; }
    setLoading(true);
    const s = createClient();
    const { error } = await s.auth.updateUser({ password: pw });
    setLoading(false);
    if (error) { setErr('Değiştirilemedi: ' + error.message); return; }
    setMsg('Şifre güncellendi.');
    setPw('');
  }

  async function logout() {
    const s = createClient();
    await s.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <>
      <h1 className="h1">Ayarlar</h1>

      {/* ——— Entegrasyon ayarları ——— */}
      <div className="card" style={{ background: '#eff6ff', borderColor: '#bfdbfe' }}>
        <h2>Entegrasyon ayarları</h2>
        <p className="sub" style={{ margin: 0 }}>
          Panelin kullandığı tüm API anahtarları ve hesap bilgileri. Yeni bir firma kurarken bu bölümü doldurun,
          sonra aşağıdan <b>.env dosyasını indirin</b> ve Vercel değişkenlerini kopyalayın.
          Değerler yalnızca bu firmanın kendi Supabase veritabanında saklanır.
        </p>
      </div>

      {!loaded && <p className="sub">Ayarlar yükleniyor…</p>}

      {loaded && GROUPS.map((g) => (
        <div className="card" key={g.id}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
            onClick={() => setOpen((p) => ({ ...p, [g.id]: !p[g.id] }))}>
            <h2 style={{ margin: 0, flex: 1 }}>{g.title}</h2>
            <span className="chip" style={filledCount(g) ? { background: '#f0fdf4', color: '#16a34a' } : { background: '#f5f5f4', color: '#a8a29e' }}>
              {filledCount(g)}/{g.fields.length} dolu
            </span>
            <span style={{ fontSize: 13, color: '#a8a29e' }}>{open[g.id] ? '▾' : '▸'}</span>
          </div>
          {open[g.id] && (
            <div style={{ marginTop: 12, maxWidth: 560 }}>
              <p className="sub" style={{ margin: '0 0 12px' }}>{g.desc}</p>
              {g.fields.map((f) => (
                <Field key={f.key} f={f} value={values[f.key]} onChange={onChange}
                  revealed={!!reveal[f.key]} toggleReveal={toggleReveal} />
              ))}
            </div>
          )}
        </div>
      ))}

      {loaded && (
        <div className="card" style={{ position: 'sticky', bottom: 12, zIndex: 5, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button onClick={saveSettings} disabled={saving || !dirty} style={{ ...btnPrimary, opacity: saving || !dirty ? 0.5 : 1 }}>
            {saving ? 'Kaydediliyor…' : dirty ? 'Ayarları kaydet' : 'Kaydedildi'}
          </button>
          <button onClick={() => setShowEnv((v) => !v)} style={btnGhost}>{showEnv ? '.env çıktısını gizle' : '.env çıktısını göster'}</button>
          <button onClick={downloadEnv} style={btnGhost}>.env indir</button>
          {settingsMsg && <span style={{ color: '#16a34a', fontSize: 13 }}>{settingsMsg}</span>}
          {settingsErr && <span style={{ color: '#dc2626', fontSize: 13 }}>{settingsErr}</span>}
        </div>
      )}

      {loaded && showEnv && (
        <>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <h2 style={{ margin: 0, flex: 1 }}>Kök .env dosyası (backend sync script'leri)</h2>
              <button onClick={() => copyText(envText)} style={btnGhost}>Kopyala</button>
            </div>
            <p className="sub">Proje kökünde <b>.env</b> olarak kaydedin. Google servis hesabı JSON'u ayrıca <b>backend/google-credentials.json</b> dosyasına konur.</p>
            <pre style={{ background: '#1c1917', color: '#e7e5e4', padding: 14, borderRadius: 10, fontSize: 12, overflowX: 'auto', whiteSpace: 'pre' }}>{envText}</pre>
          </div>
          <div className="card">
            <h2>Vercel ortam değişkenleri (web paneli)</h2>
            <p className="sub" style={{ marginBottom: 10 }}>Vercel &gt; Project &gt; Settings &gt; Environment Variables bölümüne girilecekler:</p>
            {vercelList.length === 0 && <p className="sub">Henüz doldurulmuş değer yok.</p>}
            {vercelList.map((r) => (
              <div key={r.key} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '6px 0', borderTop: '1px solid #f5f5f4', fontSize: 12.5 }}>
                <code style={{ minWidth: 260, fontWeight: 600 }}>{r.key}</code>
                <code style={{ flex: 1, color: '#78716c', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.value}</code>
                <button onClick={() => copyText(r.value)} style={{ ...btnGhost, padding: '4px 10px', fontSize: 11.5 }}>Kopyala</button>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ——— Hesap ——— */}
      <div className="card">
        <h2>Hesap</h2>
        <p className="sub" style={{ margin: 0 }}>Giriş: <b style={{ color: '#1c1917' }}>{email || '…'}</b></p>
      </div>

      <div className="card" style={{ maxWidth: 420 }}>
        <h2>Şifre değiştir</h2>
        <form onSubmit={changePw}>
          <input type="password" placeholder="Yeni şifre" value={pw} onChange={(e) => setPw(e.target.value)} style={{ ...inputStyle, marginBottom: 10 }} />
          {err && <p style={{ color: '#dc2626', fontSize: 13, margin: '0 0 10px' }}>{err}</p>}
          {msg && <p style={{ color: '#16a34a', fontSize: 13, margin: '0 0 10px' }}>{msg}</p>}
          <button type="submit" disabled={loading} style={btnPrimary}>
            {loading ? 'Güncelleniyor...' : 'Şifreyi güncelle'}
          </button>
        </form>
      </div>

      <div className="card" style={{ maxWidth: 420 }}>
        <h2>Oturum</h2>
        <button onClick={logout}
          style={{ padding: '10px 16px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', color: '#dc2626', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>
          Çıkış yap
        </button>
      </div>
    </>
  );
}
