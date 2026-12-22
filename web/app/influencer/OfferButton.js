'use client';

import { useState } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { sendOffer } from './portalActions';

const inp = { width: '100%', padding: '6px 8px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 12.5, fontFamily: 'inherit', background: '#fff' };

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} style={{ padding: '6px 12px', borderRadius: 7, border: 'none', background: pending ? '#c4b5fd' : '#7c3aed', color: '#fff', fontSize: 12.5, fontWeight: 600, cursor: pending ? 'default' : 'pointer' }}>
      {pending ? 'Gönderiliyor…' : 'Teklifi gönder'}
    </button>
  );
}

// Kişi kartındaki "Teklif gönder": proje seç + kişisel not. Yalnız onaylı portal üyelerinde görünür.
export default function OfferButton({ influencer, campaigns = [], defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const [state, action] = useFormState(sendOffer, null);
  const [cid, setCid] = useState('');
  const camp = campaigns.find((c) => String(c.id) === cid);
  const first = String(influencer.full_name || '').trim().split(/\s+/)[0] || '';

  if (state?.ok) return <p style={{ margin: '6px 0 0', fontSize: 12.5, color: '#15803d' }}>✓ {state.text}</p>;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        style={{ marginTop: 6, padding: '4px 11px', borderRadius: 999, border: '1px solid #ddd6fe', background: '#f5f3ff', color: '#6d28d9', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
        Teklif gönder
      </button>
    );
  }
  return (
    <form action={action} style={{ display: 'grid', gap: 6, marginTop: 6, padding: '8px 10px', borderRadius: 8, border: '1px solid #ddd6fe', background: '#f5f3ff' }}>
      <input type="hidden" name="influencer_id" value={influencer.id} />
      <select name="campaign_id" required value={cid} onChange={(e) => setCid(e.target.value)} style={inp} aria-label="Proje">
        <option value="">Proje seç…</option>
        {campaigns.map((c) => <option key={c.id} value={c.id}>{c.title}{c.status === 'closed' ? ' (başvurulara kapalı)' : ''}</option>)}
      </select>
      {camp?.collab_type === 'paid' && (
        <input name="fee_amount" inputMode="decimal" defaultValue={camp.fee_amount ?? ''} placeholder="Ücret (TL)" style={inp} aria-label="Ücret" />
      )}
      <textarea name="message" rows={3} maxLength={2000} style={{ ...inp, resize: 'vertical' }} aria-label="Teklif notu"
        defaultValue={first ? `Merhaba ${first}, içeriklerini çok beğendik ve seni bu projede görmek isteriz. Detaylar proje sayfasında; uygunsan teklifi kabul etmen yeterli.` : ''} />
      {state?.error && <p style={{ margin: 0, fontSize: 12.5, color: '#b91c1c' }} role="alert">{state.error}</p>}
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <Submit />
        <button type="button" onClick={() => setOpen(false)} style={{ padding: '6px 10px', borderRadius: 7, border: '1px solid #e7e5e4', background: '#fff', fontSize: 12.5, cursor: 'pointer' }}>Vazgeç</button>
        <span style={{ fontSize: 11.5, color: '#78716c' }}>E-posta gitmez; portal bildirimi ve yazışmada görünür.</span>
      </div>
    </form>
  );
}
