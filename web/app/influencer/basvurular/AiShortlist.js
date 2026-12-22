'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// "Bu projeye en uygun 5 aday" kartı. Öneri yalnız sıralamadır: durum değişmez, e-posta gitmez.
// people: { [application_id]: { name, handle, status } } — kart adları için (modele ad gitmez).
export default function AiShortlist({ campaignId, initial, people, pendingCount }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [open, setOpen] = useState(true);

  const run = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch('/api/influencer-shortlist', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ campaignId }) });
      const d = await r.json();
      if (!r.ok || d.error) throw new Error(d.error || 'İstek başarısız');
      setData(d);
      if (d.saveError) setErr(d.saveError);
      setOpen(true);
      router.refresh();
    } catch (e) {
      setErr(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  const when = data?.created_at ? new Date(data.created_at).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' }) : null;

  return (
    <div className="card ai-short" aria-busy={busy}>
      <div className="ai-short-head">
        <div>
          <b>AI aday önerisi</b>
          <span className="sub">
            {data ? ` · ${data.considered} başvuru değerlendirildi${when ? ` · ${when}` : ''}` : ` · karar bekleyen ${pendingCount} başvurudan bu projeye en uygun 5 kişi`}
          </span>
        </div>
        <div className="ai-short-actions">
          {data && <button type="button" className="ghost" onClick={() => setOpen((v) => !v)}>{open ? 'Gizle' : 'Göster'}</button>}
          <button type="button" onClick={run} disabled={busy || !pendingCount}>{busy ? 'Değerlendiriliyor… (30-60 sn)' : data ? 'Yeniden öner' : 'En uygun 5 adayı öner'}</button>
        </div>
      </div>
      {err && <p className="ai-short-err" role="alert">{err}</p>}
      {data && open && (
        <>
          {data.summary && <p className="ai-short-sum">{data.summary}</p>}
          <ol className="ai-short-list">
            {data.picks.map((p) => {
              const who = people[p.application_id];
              return (
                <li key={p.application_id}>
                  <span className="ai-rank">{p.rank}</span>
                  <div>
                    <a href={`#basvuru-${p.application_id}`}><b>{who?.name || `Başvuru #${p.application_id}`}</b></a>
                    {who?.handle && <span className="sub"> · {who.handle}</span>}
                    {who && !['applied', 'waitlist'].includes(who.status) && <span className="sub"> · {who.statusLabel}</span>}
                    {!who && <span className="sub"> · başvuru artık yok</span>}
                    <span className="ai-fit">uyum {p.fit}</span>
                    <ul>{p.reasons.map((r, k) => <li key={k}>{r}</li>)}</ul>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="sub ai-short-note">Öneri yalnız sıralamadır; onay/ret senin kararın. Adaylar modele adsız gider (ad, e-posta, telefon, adres paylaşılmaz).</p>
        </>
      )}
    </div>
  );
}
