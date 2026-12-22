'use server';
import { revalidatePath } from 'next/cache';
import { createClient } from '../../lib/supabase/server';
import { sendEmail, resendConfigured } from '../../lib/resend';
import { cleanEmail, validEmail } from './groupCriteria';
import { buildApplicationEmail, APP_EMAILS } from './applicationEmail';

// Başvuru işlem e-postaları ("Başvurun onaylandı", "Ürünlerin kargoya verildi").
// Durum değişikliği bunları tetiklemez; yalnız başvuru kartındaki önizleme → "Gönder" tıklamasıyla çıkar.
// Her tür, başvuru başına bir kez gider.

const NO_KEY = 'RESEND_API_KEY tanımlı değil. Vercel > project-3t4cf > Settings > Environment Variables altına eklenip yeniden deploy edilmeli.';

async function ctx() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return {};
  const { data: t } = await supabase.from('tenants').select('id').limit(1).maybeSingle();
  return { supabase, user, tenant: t?.id || null };
}

// test: true → yalnız panel kullanıcısının kendi adresine "[Deneme]" olarak gider, kayıt engeline takılmaz.
export async function sendApplicationEmail({ kind, applicationId, note, confirmed, test }) {
  const def = APP_EMAILS[kind];
  if (!def) return { error: 'Bilinmeyen e-posta türü' };
  const { supabase, user, tenant } = await ctx();
  if (!tenant) return { error: 'Oturum yok ya da yetki yok' };
  if (!resendConfigured()) return { error: NO_KEY };
  if (def.needsNote && !String(note || '').trim()) return { error: 'İstenen düzenlemeleri yaz' };

  const { data: app } = await supabase.from('campaign_applications')
    .select('id,status,campaign_id,influencer_id,cargo_company,cargo_tracking, campaigns(id,title,products,collab_type), influencers(id,full_name,email)')
    .eq('id', Number(applicationId)).maybeSingle();
  if (!app) return { error: 'Başvuru bulunamadı' };
  // Kargo bilgisi her zaman kayıtlı değerden okunur (karttaki kaydedilmemiş yazı gönderilmez).
  const mail = buildApplicationEmail({
    kind, campaign: app.campaigns, name: test ? 'Deneme' : app.influencers?.full_name, note,
    cargo: { company: app.cargo_company, tracking: app.cargo_tracking },
  });

  if (test) {
    const to = cleanEmail(user.email);
    if (!validEmail(to)) return { error: 'Panel hesabının e-posta adresi yok' };
    const res = await sendEmail({ to, subject: `[Deneme] ${mail.subject}`, html: mail.html, text: mail.text });
    await supabase.from('portal_email_log').insert({
      tenant_id: tenant, campaign_id: app.campaign_id, to_email: to, template: `${def.template}_test`, subject: mail.subject,
      status: res.ok ? 'sent' : 'failed', error: res.ok ? null : res.error, sent_by: user.id, sent_at: res.ok ? new Date().toISOString() : null,
    });
    return res.ok ? { ok: true, test: true, to } : { error: res.error };
  }

  if (confirmed !== true) return { error: 'Gönderim onaylanmadı' };
  if (!def.statuses.includes(app.status)) return { error: def.notReady };
  const to = cleanEmail(app.influencers?.email);
  if (!validEmail(to)) return { error: 'Bu kişinin geçerli bir e-posta adresi yok' };

  // Mükerrer engeli: önce bak, sonra 'queued' satırı ayır (0044'teki tekil indeks yarışı da kapatır).
  const already = `Bu başvuru için ${def.label.toLocaleLowerCase('tr')} zaten gönderilmiş`;
  if (def.once !== false) {
    const { data: prior } = await supabase.from('portal_email_log').select('id')
      .eq('application_id', app.id).eq('template', def.template).in('status', ['queued', 'sent']).limit(1);
    if (prior?.length) return { error: already };
  }

  const { data: log, error: logErr } = await supabase.from('portal_email_log').insert({
    tenant_id: tenant, influencer_id: app.influencer_id, campaign_id: app.campaign_id, application_id: app.id,
    to_email: to, template: def.template, subject: mail.subject, status: 'queued', sent_by: user.id,
  }).select('id').single();
  if (logErr) return { error: logErr.code === '23505' ? already : logErr.message };

  const res = await sendEmail({ to, subject: mail.subject, html: mail.html, text: mail.text, idempotencyKey: `${kind}-${app.id}-${log.id}` });
  await supabase.from('portal_email_log').update({
    status: res.ok ? 'sent' : 'failed', error: res.ok ? null : String(res.error || 'Bilinmeyen hata').slice(0, 500),
    sent_at: res.ok ? new Date().toISOString() : null,
  }).eq('id', log.id);
  revalidatePath('/influencer/basvurular');
  return res.ok ? { ok: true, to } : { error: res.error };
}
