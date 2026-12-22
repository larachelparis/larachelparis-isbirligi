'use server';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { createClient } from '../../lib/supabase/server';
import { sendEmail, resendConfigured } from '../../lib/resend';
import { cleanEmail, validEmail } from './groupCriteria';
import { unsubscribeUrl } from './announceEmail';
import { buildPortalLaunch, PORTAL_LAUNCH_TEMPLATE, PORTAL_LAUNCH_TEST_TEMPLATE } from './portalLaunchEmail';

// "Portal açıldı" duyurusu. Projeye bağlı değil; her adrese yalnız bir kez gider (0057 tekil indeks).
// E-posta yalnız panelde açık onay + "gönder" tıklamasıyla çıkar.

const CHUNK = 10;        // bir çağrıda en çok kaç e-posta
const GAP_MS = 600;      // Resend hız sınırı: saniyede 2 istek
const NO_KEY = 'RESEND_API_KEY tanımlı değil. Vercel > project-3t4cf > Settings > Environment Variables altına eklenip yeniden deploy edilmeli.';
const PATH = '/influencer/portal-duyurusu';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ctx() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return {};
  const { data: t } = await supabase.from('tenants').select('id').limit(1).maybeSingle();
  return { supabase, user, tenant: t?.id || null };
}

async function openCount(supabase) {
  const { count } = await supabase.from('campaigns').select('id', { count: 'exact', head: true }).eq('status', 'open');
  return count || 0;
}

// Deneme: yalnız yazılan tek adrese gider, tekil engeline takılmaz.
export async function sendLaunchTest({ subject, to }) {
  const { supabase, user, tenant } = await ctx();
  if (!tenant) return { error: 'Oturum yok ya da yetki yok' };
  if (!resendConfigured()) return { error: NO_KEY };
  const email = cleanEmail(to || user.email);
  if (!validEmail(email)) return { error: 'Geçerli bir e-posta adresi yaz' };

  const mail = buildPortalLaunch({ subject, name: 'Deneme', unsubUrl: unsubscribeUrl('deneme'), openCount: await openCount(supabase) });
  const res = await sendEmail({ to: email, subject: `[Deneme] ${mail.subject}`, html: mail.html, text: mail.text });
  await supabase.from('portal_email_log').insert({
    tenant_id: tenant, to_email: email, template: PORTAL_LAUNCH_TEST_TEMPLATE, subject: mail.subject,
    status: res.ok ? 'sent' : 'failed', error: res.ok ? null : res.error, provider_id: res.id || null,
    sent_by: user.id, sent_at: res.ok ? new Date().toISOString() : null,
  });
  return res.ok ? { ok: true, to: email } : { error: res.error };
}

// Bir parça alıcıya gönderir. items: [influencer_id] · dönen: { results: [{ id, email, name, status, error }], stop?, error? }
export async function sendLaunchChunk({ batchId, subject, items, confirmed }) {
  const { supabase, tenant } = await ctx();
  if (!tenant) return { error: 'Oturum yok ya da yetki yok', stop: true };
  if (confirmed !== true) return { error: 'Gönderim onaylanmadı', stop: true };
  if (!resendConfigured()) return { error: NO_KEY, stop: true };

  const batch = /^[0-9a-f-]{36}$/i.test(String(batchId || '')) ? batchId : randomUUID();
  const wanted = [...new Set((Array.isArray(items) ? items : []).map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, CHUNK);
  if (!wanted.length) return { results: [] };

  const { data: people, error: pErr } = await supabase.from('influencers')
    .select('id,full_name,email,email_opt_out,unsubscribe_token,portal_status').in('id', wanted);
  if (pErr) return { error: pErr.message, stop: true };
  const byId = new Map((people || []).map((p) => [p.id, p]));

  const results = [];
  const sendable = [];
  for (const id of wanted) {
    const p = byId.get(id);
    if (!p || p.portal_status === 'deleted') results.push({ id, status: 'skipped', error: 'Kayıt bulunamadı' });
    else if (!validEmail(p.email)) results.push({ id, name: p.full_name, email: p.email, status: 'skipped', error: 'Geçerli e-posta yok' });
    else if (p.email_opt_out) results.push({ id, name: p.full_name, email: p.email, status: 'skipped', error: 'E-posta almak istemiyor' });
    else sendable.push(p);
  }

  const opens = await openCount(supabase);
  const subj = buildPortalLaunch({ subject, openCount: opens }).subject;
  const { data: claimed, error: cErr } = await supabase.rpc('claim_portal_launch', {
    p_batch: batch, p_subject: subj,
    p_recipients: sendable.map((p) => ({ influencer_id: p.id, email: cleanEmail(p.email) })),
  });
  if (cErr) return { error: cErr.message, stop: true, results };
  const logByEmail = new Map((claimed || []).map((r) => [r.to_email, r.id]));

  let stop = null;
  let first = true;
  for (const p of sendable) {
    const email = cleanEmail(p.email);
    const logId = logByEmail.get(email);
    const base = { id: p.id, name: p.full_name, email };
    if (!logId) { results.push({ ...base, status: 'skipped', error: 'Bu adrese daha önce gönderilmiş' }); continue; }
    logByEmail.delete(email);

    let res;
    if (stop) res = { ok: false, error: `Gönderim durdu: ${stop}` };
    else {
      if (!first) await sleep(GAP_MS);
      first = false;
      const unsubUrl = unsubscribeUrl(p.unsubscribe_token);
      const mail = buildPortalLaunch({ subject, name: p.full_name, unsubUrl, openCount: opens });
      res = await sendEmail({
        to: email, subject: mail.subject, html: mail.html, text: mail.text,
        headers: { 'List-Unsubscribe': `<${unsubUrl}>` },
        idempotencyKey: `launch-${logId}`,
      });
      if (!res.ok && res.fatal) stop = res.error;
    }
    await supabase.from('portal_email_log').update({
      status: res.ok ? 'sent' : 'failed', error: res.ok ? null : String(res.error || 'Bilinmeyen hata').slice(0, 500),
      provider_id: res.id || null, sent_at: res.ok ? new Date().toISOString() : null,
    }).eq('id', logId);
    results.push({ ...base, status: res.ok ? 'sent' : 'failed', error: res.ok ? null : res.error });
  }
  return { results, batchId: batch, stop: Boolean(stop), error: stop || null };
}

// Sayfa kapanırsa 'kuyrukta' kalan satırlar adresi kilitler; 10 dakikadan eskileri 'hata'ya çevirip serbest bırakır.
export async function releaseStuckLaunch() {
  const { supabase, tenant } = await ctx();
  if (!tenant) return;
  await supabase.from('portal_email_log')
    .update({ status: 'failed', error: 'Gönderim yarıda kaldı' })
    .eq('template', PORTAL_LAUNCH_TEMPLATE).eq('status', 'queued')
    .lt('created_at', new Date(Date.now() - 10 * 60 * 1000).toISOString());
  revalidatePath(PATH);
}
