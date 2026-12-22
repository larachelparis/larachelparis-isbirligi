import { cache } from 'react';
import { createClient } from '../../../lib/supabase/server';
import { resendConfigured } from '../../../lib/resend';
import { APP_EMAILS, APP_EMAIL_TEMPLATES } from '../applicationEmail';
import ApprovalEmailBox from './ApprovalEmailBox';

// Başvuru kartındaki e-posta adımları: "Onay e-postası" ve "Kargo e-postası".
// Sayfadaki tüm kartlar için kayıtlar ve proje ürünleri istek başına bir kez okunur (cache).
const loadLogs = cache(async () => {
  const { data } = await createClient().from('portal_email_log')
    .select('application_id,template,status,error,sent_at,created_at')
    .in('template', APP_EMAIL_TEMPLATES).order('id', { ascending: false }).limit(4000);
  const by = new Map();
  for (const l of data || []) {
    const key = `${l.application_id}:${l.template}`;
    const cur = by.get(key);
    // gönderilmiş/kuyruktaki kayıt, hata kaydından önce gelir; yoksa en yeni kayıt
    if (!cur || (cur.status === 'failed' && l.status !== 'failed')) by.set(key, l);
  }
  return by;
});

const loadProducts = cache(async () => {
  const { data } = await createClient().from('campaigns').select('id,title,products');
  return new Map((data || []).map((c) => [c.id, c]));
});

// app: campaign_applications satırı (influencers ilişkisiyle)
// only: gösterilecek türler (ör. ['shipped']); verilmezse durumuna uyan tüm türler.
export default async function ApprovalEmail({ app, only }) {
  const kinds = (only || Object.keys(APP_EMAILS)).filter((k) => APP_EMAILS[k]?.statuses.includes(app.status));
  if (!kinds.length) return null;
  const [logs, campaigns] = await Promise.all([loadLogs(), loadProducts()]);
  const c = campaigns.get(app.campaign_id) || { title: app.campaigns?.title, products: [] };
  const keyConfigured = resendConfigured();
  return kinds.map((kind) => (
    <ApprovalEmailBox
      key={kind}
      kind={kind}
      label={APP_EMAILS[kind].label}
      applicationId={app.id}
      campaign={{ title: c.title, products: c.products, collab_type: app.campaigns?.collab_type }}
      name={app.influencers?.full_name || ''}
      email={app.influencers?.email || ''}
      cargo={{ company: app.cargo_company || '', tracking: app.cargo_tracking || '' }}
      log={logs.get(`${app.id}:${APP_EMAILS[kind].template}`) || null}
      keyConfigured={keyConfigured}
    />
  ));
}
