'use client';
import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { sendLaunchTest, sendLaunchChunk, releaseStuckLaunch } from '../launchActions';
import { toRecipients, cleanEmail } from '../groupCriteria';
import { unsubscribeUrl } from '../announceEmail';
import { buildPortalLaunch, LAUNCH_DEFAULT_SUBJECT, PORTAL_LAUNCH_TEMPLATE } from '../portalLaunchEmail';

const CHUNK = 10;
const inp = { width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #e7e5e4', fontSize: 13.5, fontFamily: 'inherit', background: '#fff', minWidth: 0 };
const lbl = { display: 'grid', gap: 4, fontSize: 12.5, color: '#57534e', fontWeight: 600 };
const h2 = { fontSize: 14, margin: '0 0 10px' };
const btn = { padding: '7px 13px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: '#1c1917', textDecoration: 'none' };
const btnPrimary = { ...btn, background: '#1c1917', borderColor: '#1c1917', color: '#fff', padding: '9px 18px', fontSize: 13.5 };
const check = { display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13.5, color: '#1c1917' };
const warn = { background: '#fffbeb', borderColor: '#fde68a' };
const bad = { background: '#fef2f2', borderColor: '#fecaca' };
const n = (v) => Number(v).toLocaleString('tr-TR');
const saat = (d) => (d ? new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }).format(new Date(d)) : '');
const RESULT = { sent: ['Gönderildi', '#16a34a'], failed: ['Hata', '#b91c1c'], skipped: ['Atlandı', '#b45309'], waiting: ['Bekliyor', '#78716c'] };
const AUDIENCE = [
  ['all', 'Herkes', 'E-postası geçerli olan tüm influencer kayıtları'],
  ['worked', 'Yalnız birlikte çalışılanlar', 'Daha önce iş birliği yapılan kişiler'],
  ['groups', 'Seçtiğim gruplar', 'Gruplar sayfasında tanımlı gruplardan'],
];

// Öncelik: birlikte çalışılanlar, sonra en yeni başvuranlar.
const priority = (a, b) => (Number(b.worked) - Number(a.worked)) || String(b.submitted_at || '').localeCompare(String(a.submitted_at || '')) || (b.id - a.id);

export default function LaunchPanel({ people, groups, logs, openCount, keyConfigured, from, replyTo, defaultTestTo }) {
  const router = useRouter();
  const [audience, setAudience] = useState('all');
  const [selected, setSelected] = useState([]);
  const [limit, setLimit] = useState(200);
  const [subject, setSubject] = useState(LAUNCH_DEFAULT_SUBJECT);
  const [testTo, setTestTo] = useState(defaultTestTo);
  const [testMsg, setTestMsg] = useState(null);
  const [testing, setTesting] = useState(false);
  const [agree, setAgree] = useState(false);
  const [sending, setSending] = useState(false);
  const [results, setResults] = useState([]);
  const [runNote, setRunNote] = useState(null);
  const stopRef = useRef(false);

  const launchLogs = useMemo(() => logs.filter((l) => l.template === PORTAL_LAUNCH_TEMPLATE), [logs]);
  const already = useMemo(() => new Set(launchLogs.filter((l) => l.status !== 'failed').map((l) => cleanEmail(l.to_email))), [launchLogs]);
  const stuck = launchLogs.filter((l) => l.status === 'queued');
  const sentCount = launchLogs.filter((l) => l.status === 'sent').length;
  const failedUnique = [...new Map(launchLogs.filter((l) => l.status === 'failed' && !already.has(cleanEmail(l.to_email))).map((l) => [cleanEmail(l.to_email), l])).values()];

  const plan = useMemo(() => {
    let list = people;
    if (audience === 'worked') list = people.filter((p) => p.worked);
    if (audience === 'groups') {
      const ids = new Set(groups.filter((g) => selected.includes(g.id)).flatMap((g) => g.ids));
      list = people.filter((p) => ids.has(p.id));
    }
    const { recipients, noEmail, optedOut, duplicates } = toRecipients(list);
    const fresh = recipients.filter((p) => !already.has(cleanEmail(p.email))).sort(priority);
    const cap = Math.max(1, Math.min(5000, Math.round(Number(limit) || 0) || 1));
    return { total: list.length, fresh, round: fresh.slice(0, cap), noEmail, optedOut, duplicates, repeat: recipients.length - fresh.length };
  }, [people, groups, audience, selected, limit, already]);

  const sample = plan.round[0];
  const preview = useMemo(
    () => buildPortalLaunch({ subject, name: sample?.full_name || 'Ayşe', unsubUrl: unsubscribeUrl('ornek'), openCount }),
    [subject, sample, openCount],
  );

  const reset = () => setAgree(false);
  const toggle = (id) => { reset(); setSelected((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); };

  const sendTest = async () => {
    setTesting(true); setTestMsg(null);
    const res = await sendLaunchTest({ subject, to: testTo });
    setTestMsg(res?.ok ? { ok: true, text: `Deneme e-postası ${res.to} adresine gönderildi.` } : { ok: false, text: res?.error || 'Gönderilemedi' });
    setTesting(false);
  };

  const sendAll = async () => {
    const queue = plan.round;
    if (!queue.length || !agree) return;
    if (!window.confirm(`Portal duyurusu ${n(queue.length)} kişiye e-postayla gönderilecek. Geri alınamaz. Devam edilsin mi?`)) return;
    stopRef.current = false;
    setSending(true); setRunNote(null);
    setResults(queue.map((p) => ({ id: p.id, name: p.full_name, email: cleanEmail(p.email), status: 'waiting' })));
    const batchId = crypto.randomUUID();
    let note = null;
    for (let i = 0; i < queue.length; i += CHUNK) {
      if (stopRef.current) { note = 'Gönderimi sen durdurdun. Kalanlar gönderilmedi; aynı ekrandan devam edebilirsin.'; break; }
      let res;
      try {
        res = await sendLaunchChunk({ batchId, subject, items: queue.slice(i, i + CHUNK).map((p) => p.id), confirmed: true });
      } catch (e) {
        res = { error: `Sunucuya ulaşılamadı: ${e.message}`, stop: true };
      }
      if (res?.results?.length) {
        const got = new Map(res.results.map((r) => [r.id, r]));
        setResults((prev) => prev.map((r) => (got.has(r.id) ? { ...r, ...got.get(r.id) } : r)));
      }
      if (res?.stop || (res?.error && !res?.results)) { note = `Gönderim durdu: ${res.error || 'bilinmeyen hata'}. Kalanlar gönderilmedi.`; break; }
    }
    setRunNote(note);
    setSending(false);
    setAgree(false);
    router.refresh();
  };

  const tally = results.reduce((a, r) => ({ ...a, [r.status]: (a[r.status] || 0) + 1 }), {});
  const blocked = sending || !agree || !plan.round.length || !keyConfigured;

  return (
    <>
      {!keyConfigured && (
        <div className="card" style={bad} role="alert">
          <b style={{ fontSize: 14 }}>Resend anahtarı tanımlı değil</b>
          <p style={{ margin: '4px 0 0', fontSize: 13.5 }}>E-posta gönderilemez. Vercel’de <b>project-3t4cf</b> projesine <code>RESEND_API_KEY</code> eklenip yeniden deploy edilmeli. Önizleme ve alıcı listesi anahtar olmadan da çalışır.</p>
        </div>
      )}
      {openCount === 0 && (
        <div className="card" style={warn}>
          <p style={{ margin: 0, fontSize: 13.5 }}>
            Portalda şu an yayında proje yok. E-postadaki ilk madde bu yüzden “Yeni projeler … ilk burada görünecek” diye gidiyor.
            Gönderimden önce bir projeyi yayına alırsan madde kendiliğinden “Açık projeler” olur ve giriş yapanlar boş bir sayfa görmez.
          </p>
        </div>
      )}

      <div className="card">
        <h2 style={h2}>1 · Alıcılar</h2>
        <div style={{ display: 'grid', gap: 8 }}>
          {AUDIENCE.map(([v, label, hint]) => (
            <label key={v} style={check}>
              <input type="radio" name="audience" checked={audience === v} onChange={() => { reset(); setAudience(v); }} disabled={sending} style={{ marginTop: 3 }} />
              <span><b>{label}</b><br /><span style={{ color: '#78716c', fontSize: 12.5 }}>{hint}</span></span>
            </label>
          ))}
        </div>
        {audience === 'groups' && (
          <div style={{ display: 'grid', gap: 6, margin: '10px 0 0 24px' }}>
            {!groups.length && <span className="sub" style={{ fontSize: 13 }}>Henüz grup yok.</span>}
            {groups.map((g) => (
              <label key={g.id} style={check}>
                <input type="checkbox" checked={selected.includes(g.id)} onChange={() => toggle(g.id)} disabled={sending} style={{ marginTop: 3 }} />
                <span>{g.name} · {n(g.ids.length)} kişi</span>
              </label>
            ))}
          </div>
        )}

        <label style={{ ...lbl, marginTop: 14, maxWidth: 360 }}>
          Bu turda en çok kaç kişiye
          <input type="number" min={1} max={5000} value={limit} onChange={(e) => { reset(); setLimit(e.target.value); }} disabled={sending} style={inp} />
          <span style={{ fontWeight: 400, color: '#78716c' }}>
            Gönderen alan adının geçmişi kısa; ilk gün ~200 ile başlayıp kalanı 2–3 güne bölmek spam klasörüne düşme riskini azaltır. Sıra: önce birlikte çalışılanlar, sonra en yeni başvuranlar.
          </span>
        </label>

        <p style={{ margin: '12px 0 0', fontSize: 13.5 }}>
          <b>Bu turda {n(plan.round.length)} kişiye gönderilecek</b>
          {plan.fresh.length > plan.round.length ? <span> · sonraki turlara {n(plan.fresh.length - plan.round.length)} kişi kalır</span> : null}.{' '}
          <span className="sub" style={{ fontSize: 12.5 }}>
            {[`seçimde ${n(plan.total)} kayıt`, plan.repeat ? `${n(plan.repeat)} adrese daha önce gönderilmiş` : null,
              plan.duplicates ? `${n(plan.duplicates)} mükerrer adres teke indirildi` : null,
              plan.noEmail ? `${n(plan.noEmail)} kaydın e-postası yok` : null,
              plan.optedOut ? `${n(plan.optedOut)} kişi e-posta istemiyor` : null].filter(Boolean).join(' · ')}
          </span>
        </p>
        {plan.round.length > 0 && (
          <details style={{ marginTop: 8 }}>
            <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>Bu turun alıcı listesi ({n(plan.round.length)})</summary>
            <div style={{ maxHeight: 280, overflow: 'auto', marginTop: 8, border: '1px solid #f5f5f4', borderRadius: 8, padding: '4px 10px' }}>
              {plan.round.map((p) => (
                <div key={p.id} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '5px 0', borderTop: '1px solid #f5f5f4', fontSize: 13 }}>
                  <b style={{ flex: '1 1 160px', minWidth: 0 }}>{p.full_name || '(adsız)'}{p.worked ? <span style={{ color: '#16a34a', fontWeight: 600 }}> · çalışıldı</span> : null}</b>
                  <span style={{ flex: '2 1 200px', minWidth: 0, color: '#57534e', overflowWrap: 'anywhere' }}>{cleanEmail(p.email)}</span>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>

      <div className="card">
        <h2 style={h2}>2 · E-posta</h2>
        <label style={lbl}>Konu<input value={subject} onChange={(e) => { reset(); setSubject(e.target.value); }} maxLength={150} disabled={sending} style={inp} /></label>
        <p className="sub" style={{ margin: '10px 0 8px', fontSize: 12.5 }}>
          Gönderen: {from} · Yanıtlar: {replyTo}<br />
          Metin onaylı taslaktan gelir; “Merhaba {'{ad}'}” kısmı her kişinin adıyla dolar. Her e-postada kişiye özel “almak istemiyorum” bağlantısı bulunur.
        </p>
        <div style={{ border: '1px solid #e7e5e4', borderRadius: 8, overflow: 'hidden' }}>
          <div style={{ padding: '8px 12px', background: '#fafaf9', borderBottom: '1px solid #e7e5e4', fontSize: 13 }}><span style={{ color: '#78716c' }}>Konu:</span> <b>{preview.subject}</b></div>
          <iframe title="E-posta önizlemesi" srcDoc={preview.html} sandbox="" style={{ width: '100%', height: 640, border: 0, display: 'block', background: '#f3f6f8' }} />
        </div>
      </div>

      <div className="card">
        <h2 style={h2}>3 · Önce kendine deneme gönder</h2>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="kendi adresin" style={{ ...inp, flex: '1 1 220px', width: 'auto' }} />
          <button type="button" onClick={sendTest} disabled={testing || !keyConfigured} style={{ ...btn, opacity: testing || !keyConfigured ? 0.5 : 1 }}>{testing ? 'Gönderiliyor…' : 'Deneme gönder'}</button>
        </div>
        <p className="sub" style={{ margin: '8px 0 0', fontSize: 12.5 }}>Yalnız bu adrese gider; konu başına “[Deneme]” eklenir ve listeden kimseye gitmez.</p>
        {testMsg && <p role="status" style={{ margin: '8px 0 0', fontSize: 13, fontWeight: 600, color: testMsg.ok ? '#16a34a' : '#b91c1c' }}>{testMsg.text}</p>}
      </div>

      <div className="card">
        <h2 style={h2}>4 · Gönder</h2>
        <label style={check}>
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} disabled={sending || !plan.round.length} style={{ marginTop: 3 }} />
          <span>Alıcı listesini ve e-posta metnini kontrol ettim; {n(plan.round.length)} kişiye gönderilmesini onaylıyorum.</span>
        </label>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 }}>
          <button type="button" onClick={sendAll} disabled={blocked} style={{ ...btnPrimary, opacity: blocked ? 0.45 : 1 }}>
            {sending ? `Gönderiliyor… ${n((tally.sent || 0) + (tally.failed || 0) + (tally.skipped || 0))}/${n(results.length)}` : `${n(plan.round.length)} kişiye gönder`}
          </button>
          {sending && <button type="button" onClick={() => { stopRef.current = true; }} style={btn}>Durdur</button>}
          <span className="sub" style={{ fontSize: 12.5 }}>
            {!keyConfigured ? 'Resend anahtarı tanımlı değil.' : `Saniyede en çok 2 e-posta gider (yaklaşık ${Math.max(1, Math.ceil(plan.round.length * 0.7 / 60))} dk). Bitene kadar bu sekmeyi kapatma.`}
          </span>
        </div>

        {runNote && <p role="alert" style={{ margin: '12px 0 0', fontSize: 13.5, fontWeight: 600, color: '#b91c1c' }}>{runNote}</p>}
        {results.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <b style={{ fontSize: 13 }}>
              Bu gönderim: {n(tally.sent || 0)} gitti · {n(tally.failed || 0)} hata · {n(tally.skipped || 0)} atlandı{tally.waiting ? ` · ${n(tally.waiting)} bekliyor` : ''}
            </b>
            <div style={{ maxHeight: 360, overflow: 'auto', marginTop: 8, border: '1px solid #f5f5f4', borderRadius: 8, padding: '4px 10px' }}>
              {results.map((r) => (
                <div key={r.id} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '5px 0', borderTop: '1px solid #f5f5f4', fontSize: 13 }}>
                  <span style={{ flex: '0 0 92px', fontWeight: 700, color: RESULT[r.status][1] }}>{RESULT[r.status][0]}</span>
                  <b style={{ flex: '1 1 140px', minWidth: 0 }}>{r.name || '(adsız)'}</b>
                  <span style={{ flex: '2 1 200px', minWidth: 0, color: '#57534e', overflowWrap: 'anywhere' }}>{r.email}{r.error ? ` — ${r.error}` : ''}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <h2 style={h2}>Gönderim geçmişi</h2>
        <p style={{ margin: 0, fontSize: 13.5 }}>
          {n(sentCount)} adrese gönderildi{failedUnique.length ? ` · ${n(failedUnique.length)} adreste hata (yeniden gönderilebilir)` : ''}{stuck.length ? ` · ${n(stuck.length)} adres kuyrukta kalmış` : ''}
          {!launchLogs.length && ' — henüz gönderim yok.'}
        </p>
        {stuck.length > 0 && !sending && (
          <form action={releaseStuckLaunch} style={{ marginTop: 10 }}>
            <p className="sub" style={{ margin: '0 0 6px', fontSize: 12.5 }}>Kuyrukta kalan adresler, sayfa gönderim sırasında kapandıysa oluşur ve o adrese yeniden gönderimi engeller. 10 dakikadan eski olanları serbest bırakabilirsin; gidip gitmediği belli değilse önce Resend panelinden kontrol et.</p>
            <button style={btn}>Kuyrukta kalanları serbest bırak</button>
          </form>
        )}
        {failedUnique.length > 0 && (
          <details style={{ marginTop: 10 }}>
            <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>Hata alan adresler ({n(failedUnique.length)})</summary>
            {failedUnique.slice(0, 200).map((l) => (
              <div key={l.id} style={{ padding: '5px 0', borderTop: '1px solid #f5f5f4', fontSize: 13, overflowWrap: 'anywhere' }}>
                <b>{l.to_email}</b> · {saat(l.created_at)} — <span style={{ color: '#b91c1c' }}>{l.error || 'Bilinmeyen hata'}</span>
              </div>
            ))}
          </details>
        )}
        {sentCount > 0 && (
          <details style={{ marginTop: 10 }}>
            <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>Gönderilen adresler ({n(sentCount)})</summary>
            <div style={{ maxHeight: 280, overflow: 'auto' }}>
              {launchLogs.filter((l) => l.status === 'sent').map((l) => (
                <div key={l.id} style={{ padding: '5px 0', borderTop: '1px solid #f5f5f4', fontSize: 13, overflowWrap: 'anywhere' }}>{l.to_email} · {saat(l.sent_at)}</div>
              ))}
            </div>
          </details>
        )}
      </div>
    </>
  );
}
