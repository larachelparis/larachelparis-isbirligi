'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '../../lib/supabase/server';
import { sendEmail, resendConfigured } from '../../lib/resend';
import { cleanEmail, validEmail } from './groupCriteria';
import { unsubscribeUrl } from './announceEmail';
import { buildApproval, APPROVAL_TEMPLATE } from './approvalEmail';

// Portal kaydını onaylar. E-posta yalnız onay formundaki "Kişiye e-postayla haber ver" kutucuğu işaretliyse gider
// (panelde açık tıklama); kişiye bu e-posta en çok bir kez gider.

const BACK = '/influencer/basvurular?sekme=influencer';

export async function approveRegistration(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { data: t } = await supabase.from('tenants').select('id').limit(1).maybeSingle();
  if (!t) return;

  const id = Number(formData.get('id'));
  const notify = formData.get('notify') === '1';
  const { data: p } = await supabase.from('influencers')
    .select('id,full_name,email,portal_status,unsubscribe_token').eq('id', id).maybeSingle();
  if (!p) redirect(BACK);

  const { data: changed } = await supabase.from('influencers')
    .update({ portal_status: 'active' }).eq('id', id).eq('portal_status', 'pending').select('id');
  revalidatePath('/influencer/basvurular');
  if (!changed?.length) redirect(`${BACK}&onay=${id}&mail=none`);
  if (!notify) redirect(`${BACK}&onay=${id}&mail=off`);

  const email = cleanEmail(p.email);
  if (!validEmail(email)) redirect(`${BACK}&onay=${id}&mail=noaddr`);
  if (!resendConfigured()) redirect(`${BACK}&onay=${id}&mail=nokey`);

  const { count } = await supabase.from('portal_email_log').select('id', { count: 'exact', head: true })
    .eq('influencer_id', id).eq('template', APPROVAL_TEMPLATE).in('status', ['queued', 'sent']);
  if (count) redirect(`${BACK}&onay=${id}&mail=already`);

  const { data: log } = await supabase.from('portal_email_log').insert({
    tenant_id: t.id, influencer_id: id, to_email: email, template: APPROVAL_TEMPLATE,
    subject: buildApproval({}).subject, status: 'queued', sent_by: user.id,
  }).select('id').single();

  const unsubUrl = unsubscribeUrl(p.unsubscribe_token);
  const mail = buildApproval({ name: p.full_name, unsubUrl });
  const res = await sendEmail({
    to: email, subject: mail.subject, html: mail.html, text: mail.text,
    headers: { 'List-Unsubscribe': `<${unsubUrl}>` },
    idempotencyKey: log ? `approved-${log.id}` : undefined,
  });
  if (log) {
    await supabase.from('portal_email_log').update({
      status: res.ok ? 'sent' : 'failed', error: res.ok ? null : String(res.error || 'Bilinmeyen hata').slice(0, 500),
      provider_id: res.id || null, sent_at: res.ok ? new Date().toISOString() : null,
    }).eq('id', log.id);
  }
  redirect(`${BACK}&onay=${id}&mail=${res.ok ? 'sent' : 'failed'}`);
}
