import Link from 'next/link';
import { RESEND_FROM, RESEND_REPLY_TO } from '../../../lib/resend';
import { buildApproval } from '../approvalEmail';
import { unsubscribeUrl } from '../announceEmail';

// Kayıt onayı e-postasının önizlemesi (gönderim yok).
export default function OnayEpostasi() {
  const mail = buildApproval({ name: 'Ayşe', unsubUrl: unsubscribeUrl('ornek') });
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginBottom: 6 }}>
        <h1 className="h1" style={{ margin: 0 }}>Kayıt onayı e-postası</h1>
        <Link href="/influencer/basvurular?sekme=influencer" style={{ fontSize: 13, color: '#57534e' }}>← Kayıt onayına dön</Link>
      </div>
      <p className="sub" style={{ marginBottom: 14 }}>
        Kayıt onayında “E-postayla haber ver” işaretliyse kişiye bu e-posta gider; her kişiye en çok bir kez. Gönderen: {RESEND_FROM} · Yanıtlar: {RESEND_REPLY_TO}
      </p>
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '8px 12px', background: '#fafaf9', borderBottom: '1px solid #e7e5e4', fontSize: 13 }}><span style={{ color: '#78716c' }}>Konu:</span> <b>{mail.subject}</b></div>
        <iframe title="E-posta önizlemesi" srcDoc={mail.html} sandbox="" style={{ width: '100%', height: 760, border: 0, display: 'block', background: '#f3f6f8' }} />
      </div>
    </>
  );
}
