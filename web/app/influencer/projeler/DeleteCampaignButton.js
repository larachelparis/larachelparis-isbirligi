'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { deleteCampaign } from '../portalActions';

// Taslaktaki projeyi tamamen siler; neyin gideceğini söyleyip onay alır. Geri alınamaz.
const btn = { padding: '6px 12px', borderRadius: 8, border: '1px solid #fca5a5', background: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: '#b91c1c' };

export default function DeleteCampaignButton({ id, title, applications = 0, messages = 0 }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const run = async () => {
    const parts = [
      applications ? `${applications} başvuru (aşama, kargo, içerik ve ödeme bilgileriyle)` : null,
      messages ? `${messages} mesaj ve ekli dosyaları` : null,
    ].filter(Boolean);
    const lines = [
      `“${title}” projesi tamamen silinecek.`,
      parts.length ? `Birlikte silinecekler: ${parts.join(', ')}.` : 'Projeye bağlı başvuru yok.',
      'Influencer kayıtları ve Shopify\'da açılmış siparişler silinmez.',
      'Bu işlem geri alınamaz. Devam edilsin mi?',
    ];
    if (!window.confirm(lines.join('\n\n'))) return;
    setBusy(true); setErr(null);
    const r = await deleteCampaign({ id }).catch((e) => ({ error: e.message }));
    setBusy(false);
    if (r?.error) return setErr(r.error);
    router.refresh();
  };

  return (
    <>
      <button type="button" onClick={run} disabled={busy} style={{ ...btn, opacity: busy ? 0.6 : 1 }}>{busy ? 'Siliniyor…' : 'Sil'}</button>
      {err && <span role="alert" style={{ fontSize: 12.5, fontWeight: 600, color: '#b91c1c' }}>{err}</span>}
    </>
  );
}
