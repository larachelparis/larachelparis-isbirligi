'use client';
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { sendAnnouncementTest, sendAnnouncementChunk, releaseStuckAnnouncements } from '../../../groupActions';
import { toRecipients, cleanEmail } from '../../../groupCriteria';
import { buildAnnouncement, defaultSubject, DEFAULT_INTRO, unsubscribeUrl, projectUrl, cleanImageUrl, ANNOUNCE_TEMPLATE } from '../../../announceEmail';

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

export default function AnnouncePanel({ campaign, groups, people, logs, keyConfigured, from, replyTo, defaultTestTo, preselect }) {
  const router = useRouter();
  const [selected, setSelected] = useState(() => (preselect && groups.some((g) => g.id === preselect) ? [preselect] : []));
  const [subject, setSubject] = useState(defaultSubject(campaign));
  const [intro, setIntro] = useState(DEFAULT_INTRO);
  const [image, setImage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [imageErr, setImageErr] = useState('');
  const [testTo, setTestTo] = useState(defaultTestTo);
  const [testMsg, setTestMsg] = useState(null);
  const [testing, setTesting] = useState(false);
  const [agree, setAgree] = useState(false);
  const [sending, setSending] = useState(false);
  const [results, setResults] = useState([]);
  const [runNote, setRunNote] = useState(null);
  const stopRef = useRef(false);

  const isOpen = campaign.status === 'open';
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  // Bu proje için daha önce gönderilmiş (ya da kuyruktaki) adresler.
  const announceLogs = useMemo(() => logs.filter((l) => l.template === ANNOUNCE_TEMPLATE), [logs]);
  const already = useMemo(() => new Set(announceLogs.filter((l) => l.status !== 'failed').map((l) => cleanEmail(l.to_email))), [announceLogs]);
  const stuck = announceLogs.filter((l) => l.status === 'queued');
  const sentCount = announceLogs.filter((l) => l.status === 'sent').length;
  const failedLogs = announceLogs.filter((l) => l.status === 'failed' && !already.has(cleanEmail(l.to_email)));
  const failedUnique = [...new Map(failedLogs.map((l) => [cleanEmail(l.to_email), l])).values()];

  const plan = useMemo(() => {
    const groupOf = new Map(); // influencer_id -> ilk seçili grup
    for (const g of groups) if (selected.includes(g.id)) for (const id of g.ids) if (!groupOf.has(id)) groupOf.set(id, g.id);
    const list = [...groupOf.keys()].map((id) => byId.get(id)).filter(Boolean);
    const { recipients, noEmail, optedOut, duplicates } = toRecipients(list);
    const fresh = recipients.filter((p) => !already.has(cleanEmail(p.email)));
    return { total: list.length, recipients, fresh, noEmail, optedOut, duplicates, repeat: recipients.length - fresh.length, groupOf };
  }, [groups, selected, byId, already]);

  const sample = plan.fresh[0] || plan.recipients[0];
  const preview = useMemo(
    () => buildAnnouncement({ campaign, subject, intro, image, name: sample?.full_name || 'Ayşe', unsubUrl: unsubscribeUrl('ornek') }),
    [campaign, subject, intro, image, sample],
  );

  // Görsel yükleme: panelin ortak görsel deposu (product-images, herkese açık adres döner).
  const uploadImage = async (file) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|gif|webp)$/.test(file.type)) { setImageErr('Yalnız JPG, PNG, GIF ya da WebP yüklenebilir.'); return; }
    if (file.size > 3 * 1024 * 1024) { setImageErr('Görsel 3 MB’den küçük olmalı; e-postada büyük görsel geç açılır.'); return; }
    setUploading(true); setImageErr('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = await fetch('/api/trendyol/upload-image', { method: 'POST', body: fd });
      const d = await r.json();
      if (d.url) setImage(d.url); else setImageErr(d.error || 'Yüklenemedi');
    } catch (e) { setImageErr(String(e.message || e)); }
    setUploading(false);
  };
  const imageBad = image.trim() && !cleanImageUrl(image);

  const toggle = (id) => { setAgree(false); setSelected((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); };

  const sendTest = async () => {
    setTesting(true); setTestMsg(null);
    const res = await sendAnnouncementTest({ campaignId: campaign.id, subject, intro, image, to: testTo });
    setTestMsg(res?.ok ? { ok: true, text: `Deneme e-postası ${res.to} adresine gönderildi.` } : { ok: false, text: res?.error || 'Gönderilemedi' });
    setTesting(false);
  };

  const sendAll = async () => {
    const queue = plan.fresh;
    if (!queue.length || !agree) return;
    if (!window.confirm(`“${campaign.title}” duyurusu ${n(queue.length)} kişiye e-postayla gönderilecek. Geri alınamaz. Devam edilsin mi?`)) return;
    stopRef.current = false;
    setSending(true); setRunNote(null);
    setResults(queue.map((p) => ({ id: p.id, name: p.full_name, email: cleanEmail(p.email), status: 'waiting' })));
    const batchId = crypto.randomUUID();
    let note = null;
    for (let i = 0; i < queue.length; i += CHUNK) {
      if (stopRef.current) { note = 'Gönderimi sen durdurdun. Kalanlar gönderilmedi; aynı ekrandan devam edebilirsin.'; break; }
      const items = queue.slice(i, i + CHUNK).map((p) => ({ id: p.id, group_id: plan.groupOf.get(p.id) }));
      let res;
      try {
        res = await sendAnnouncementChunk({ campaignId: campaign.id, batchId, subject, intro, image, items, confirmed: true });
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

  return (
    <>
      {!keyConfigured && (
        <div className="card" style={bad} role="alert">
          <b style={{ fontSize: 14 }}>Resend anahtarı tanımlı değil</b>
          <p style={{ margin: '4px 0 0', fontSize: 13.5 }}>
            E-posta gönderilemez. Vercel’de <b>project-3t4cf</b> projesinin Settings → Environment Variables bölümüne <code>RESEND_API_KEY</code> adıyla
            Resend’den üretilen “Sending access” anahtarı eklenmeli, ardından proje yeniden deploy edilmeli. Önizleme ve alıcı listesi anahtar olmadan da çalışır.
          </p>
        </div>
      )}
      {!isOpen && (
        <div className="card" style={warn}>
          <p style={{ margin: 0, fontSize: 13.5 }}>Bu proje yayında değil. Önizleme ve deneme gönderimi yapabilirsin; gruba gönderim için önce projeyi yayınla (bağlantıyı açanlar projeyi görebilsin).</p>
        </div>
      )}

      <div className="card">
        <h2 style={h2}>1 · Grupları seç</h2>
        {!groups.length && <p className="sub" style={{ margin: 0 }}>Henüz grup yok. <Link href="/influencer/gruplar/yeni">Yeni grup oluştur</Link>.</p>}
        <div style={{ display: 'grid', gap: 8 }}>
          {groups.map((g) => (
            <label key={g.id} style={check}>
              <input type="checkbox" checked={selected.includes(g.id)} onChange={() => toggle(g.id)} disabled={sending} style={{ marginTop: 3 }} />
              <span><b>{g.name}</b> · {n(g.ids.length)} kişi<br /><span style={{ color: '#78716c', fontSize: 12.5 }}>{g.summary}</span></span>
            </label>
          ))}
        </div>
        {selected.length > 0 && (
          <p style={{ margin: '12px 0 0', fontSize: 13.5 }}>
            <b>{n(plan.fresh.length)} kişiye gönderilecek.</b>{' '}
            <span className="sub" style={{ fontSize: 12.5 }}>
              {[`seçili gruplarda ${n(plan.total)} kişi`, plan.repeat ? `${n(plan.repeat)} adrese bu proje daha önce gönderilmiş` : null,
                plan.duplicates ? `${n(plan.duplicates)} mükerrer adres teke indirildi` : null,
                plan.noEmail ? `${n(plan.noEmail)} kişinin e-postası yok` : null,
                plan.optedOut ? `${n(plan.optedOut)} kişi e-posta istemiyor` : null].filter(Boolean).join(' · ')}
            </span>
          </p>
        )}
        {plan.fresh.length > 0 && (
          <details style={{ marginTop: 8 }}>
            <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>Alıcı listesini göster ({n(plan.fresh.length)})</summary>
            <div style={{ maxHeight: 280, overflow: 'auto', marginTop: 8, border: '1px solid #f5f5f4', borderRadius: 8, padding: '4px 10px' }}>
              {plan.fresh.map((p) => (
                <div key={p.id} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '5px 0', borderTop: '1px solid #f5f5f4', fontSize: 13 }}>
                  <b style={{ flex: '1 1 160px', minWidth: 0 }}>{p.full_name || '(adsız)'}</b>
                  <span style={{ flex: '2 1 200px', minWidth: 0, color: '#57534e', overflowWrap: 'anywhere' }}>{cleanEmail(p.email)}</span>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>

      <div className="card">
        <h2 style={h2}>2 · E-posta</h2>
        <div style={{ display: 'grid', gap: 12 }}>
          <label style={lbl}>Konu<input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={150} disabled={sending} style={inp} /></label>
          <label style={lbl}>Giriş cümlesi<textarea value={intro} onChange={(e) => setIntro(e.target.value)} rows={3} maxLength={600} disabled={sending} style={{ ...inp, resize: 'vertical' }} /></label>
          <div style={lbl}>
            Görsel (isteğe bağlı)
            <span style={{ fontWeight: 400, color: '#78716c' }}>Giriş cümlesinin altında, proje kutusunun üstünde görünür; tıklayan proje sayfasına gider. Yatay görsel önerilir (ör. 1200×630).</span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input value={image} onChange={(e) => { setImage(e.target.value); setImageErr(''); }} placeholder="https://… görsel adresi" disabled={sending || uploading} style={{ ...inp, flex: '1 1 260px', width: 'auto' }} />
              <label style={{ ...btn, opacity: sending || uploading ? 0.5 : 1 }}>
                {uploading ? 'Yükleniyor…' : 'Bilgisayardan yükle'}
                <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" disabled={sending || uploading} style={{ display: 'none' }}
                  onChange={(e) => { uploadImage(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
              {campaign.cover_image && image !== campaign.cover_image && (
                <button type="button" onClick={() => { setImage(campaign.cover_image); setImageErr(''); }} disabled={sending} style={btn}>Kapak görselini kullan</button>
              )}
              {image && <button type="button" onClick={() => { setImage(''); setImageErr(''); }} disabled={sending} style={btn}>Kaldır</button>}
            </div>
            {(imageErr || imageBad) && <span style={{ fontWeight: 400, color: '#b91c1c' }}>{imageErr || 'Adres https:// ile başlamalı; bu hâliyle e-postaya eklenmez.'}</span>}
          </div>
        </div>
        <p className="sub" style={{ margin: '10px 0 8px', fontSize: 12.5 }}>
          Gönderen: {from} · Yanıtlar: {replyTo} · Bağlantı: {projectUrl(campaign.id)}<br />
          Proje başlığı, özet, iş birliği türü, platform ve son başvuru tarihi projeden alınır; değiştirmek için projeyi düzenle. Her e-postada kişiye özel “almak istemiyorum” bağlantısı bulunur.
        </p>
        <div style={{ border: '1px solid #e7e5e4', borderRadius: 8, overflow: 'hidden' }}>
          <div style={{ padding: '8px 12px', background: '#fafaf9', borderBottom: '1px solid #e7e5e4', fontSize: 13 }}><span style={{ color: '#78716c' }}>Konu:</span> <b>{preview.subject}</b></div>
          <iframe title="E-posta önizlemesi" srcDoc={preview.html} sandbox="" style={{ width: '100%', height: 560, border: 0, display: 'block', background: '#f3f6f8' }} />
        </div>
      </div>

      <div className="card">
        <h2 style={h2}>3 · Önce kendine deneme gönder</h2>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="kendi adresin" style={{ ...inp, flex: '1 1 220px', width: 'auto' }} />
          <button type="button" onClick={sendTest} disabled={testing || !keyConfigured} style={{ ...btn, opacity: testing || !keyConfigured ? 0.5 : 1 }}>{testing ? 'Gönderiliyor…' : 'Deneme gönder'}</button>
        </div>
        <p className="sub" style={{ margin: '8px 0 0', fontSize: 12.5 }}>Yalnız bu adrese gider; konu başına “[Deneme]” eklenir, gruptaki kimseye gitmez ve tekrar sayılmaz.</p>
        {testMsg && <p role="status" style={{ margin: '8px 0 0', fontSize: 13, fontWeight: 600, color: testMsg.ok ? '#16a34a' : '#b91c1c' }}>{testMsg.text}</p>}
      </div>

      <div className="card">
        <h2 style={h2}>4 · Gruba gönder</h2>
        <label style={check}>
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} disabled={sending || !plan.fresh.length} style={{ marginTop: 3 }} />
          <span>Alıcı listesini ve e-posta metnini kontrol ettim; {n(plan.fresh.length)} kişiye gönderilmesini onaylıyorum.</span>
        </label>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 }}>
          <button type="button" onClick={sendAll} disabled={sending || !agree || !plan.fresh.length || !keyConfigured || !isOpen}
            style={{ ...btnPrimary, opacity: sending || !agree || !plan.fresh.length || !keyConfigured || !isOpen ? 0.45 : 1 }}>
            {sending ? `Gönderiliyor… ${n((tally.sent || 0) + (tally.failed || 0) + (tally.skipped || 0))}/${n(results.length)}` : `${n(plan.fresh.length)} kişiye gönder`}
          </button>
          {sending && <button type="button" onClick={() => { stopRef.current = true; }} style={btn}>Durdur</button>}
          <span className="sub" style={{ fontSize: 12.5 }}>
            {!keyConfigured ? 'Resend anahtarı tanımlı değil.' : !isOpen ? 'Proje yayında değil.' : !selected.length ? 'Önce grup seç.'
              : `Saniyede en çok 2 e-posta gider (yaklaşık ${Math.max(1, Math.ceil(plan.fresh.length * 0.7 / 60))} dk). Bitene kadar bu sekmeyi kapatma.`}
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
        <h2 style={h2}>Bu projenin gönderim geçmişi</h2>
        <p style={{ margin: 0, fontSize: 13.5 }}>
          {n(sentCount)} adrese gönderildi{failedUnique.length ? ` · ${n(failedUnique.length)} adreste hata (yeniden gönderilebilir)` : ''}{stuck.length ? ` · ${n(stuck.length)} adres kuyrukta kalmış` : ''}
          {!announceLogs.length && ' — henüz gönderim yok.'}
        </p>
        {stuck.length > 0 && !sending && (
          <form action={releaseStuckAnnouncements} style={{ marginTop: 10 }}>
            <input type="hidden" name="campaign_id" value={campaign.id} />
            <p className="sub" style={{ margin: '0 0 6px', fontSize: 12.5 }}>Kuyrukta kalan adresler, sayfa gönderim sırasında kapandıysa oluşur ve o adrese yeniden gönderimi engeller. 10 dakikadan eski olanları serbest bırakabilirsin; o kişilere e-postanın gidip gitmediği belli değilse önce Resend panelinden kontrol et.</p>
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
              {announceLogs.filter((l) => l.status === 'sent').map((l) => (
                <div key={l.id} style={{ padding: '5px 0', borderTop: '1px solid #f5f5f4', fontSize: 13, overflowWrap: 'anywhere' }}>{l.to_email} · {saat(l.sent_at)}</div>
              ))}
            </div>
          </details>
        )}
      </div>
    </>
  );
}
