'use server';
import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '../../lib/supabase/server';
import { sendEmail, resendConfigured } from '../../lib/resend';
import { normalizeCriteria, cleanEmail, validEmail } from './groupCriteria';
import { buildAnnouncement, unsubscribeUrl, ANNOUNCE_TEMPLATE, ANNOUNCE_TEST_TEMPLATE } from './announceEmail';

// Influencer grupları ve proje duyuru e-postası.
// E-posta yalnız buradaki iki aksiyonla çıkar ve ikisi de panelde açık bir "gönder" tıklaması ister;
// proje/başvuru durum değişiklikleri (portalActions.js) e-posta göndermez.

const CHUNK = 10;        // bir çağrıda en çok kaç e-posta
const GAP_MS = 600;      // Resend hız sınırı: saniyede 2 istek
const NO_KEY = 'RESEND_API_KEY tanımlı değil. Vercel > project-3t4cf > Settings > Environment Variables altına eklenip yeniden deploy edilmeli.';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ids = (v) => [...new Set((Array.isArray(v) ? v : []).map(Number).filter((n) => Number.isInteger(n) && n > 0))];

// tenants RLS'i yalnız sahibin satırını döndürür: tenant yoksa kullanıcı panel sahibi değildir.
async function ctx() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return {};
  const { data: t } = await supabase.from('tenants').select('id').limit(1).maybeSingle();
  return { supabase, user, tenant: t?.id || null };
}

// ---- Gruplar ----------------------------------------------------------------------------------

// payload: { id?, name, note, criteria, include: [id], exclude: [id], member_count }
export async function saveGroup(payload) {
  const { supabase, tenant } = await ctx();
  if (!tenant) return { error: 'Oturum yok ya da yetki yok' };
  const name = String(payload?.name || '').trim().slice(0, 80);
  if (!name) return { error: 'Gruba bir isim ver' };

  const row = {
    name,
    note: String(payload?.note || '').trim().slice(0, 500) || null,
    criteria: normalizeCriteria(payload?.criteria),
    member_count: Math.max(0, Math.round(Number(payload?.member_count) || 0)),
    updated_at: new Date().toISOString(),
  };
  let id = Number(payload?.id) || null;
  if (id) {
    const { error } = await supabase.from('influencer_groups').update(row).eq('id', id);
    if (error) return { error: error.code === '23505' ? 'Bu isimde bir grup zaten var' : error.message };
  } else {
    const { data, error } = await supabase.from('influencer_groups').insert({ ...row, tenant_id: tenant }).select('id').single();
    if (error) return { error: error.code === '23505' ? 'Bu isimde bir grup zaten var' : error.message };
    id = data.id;
  }

  // Elle ekleme/çıkarma listesi bütün olarak yeniden yazılır.
  const exclude = ids(payload?.exclude);
  const include = ids(payload?.include).filter((x) => !exclude.includes(x));
  const members = [
    ...include.map((influencer_id) => ({ group_id: id, influencer_id, tenant_id: tenant, mode: 'include' })),
    ...exclude.map((influencer_id) => ({ group_id: id, influencer_id, tenant_id: tenant, mode: 'exclude' })),
  ];
  const { error: delErr } = await supabase.from('influencer_group_members').delete().eq('group_id', id);
  if (delErr) return { error: delErr.message };
  for (let i = 0; i < members.length; i += 500) {
    const { error } = await supabase.from('influencer_group_members').insert(members.slice(i, i + 500));
    if (error) return { error: error.message };
  }
  revalidatePath('/influencer/gruplar');
  redirect('/influencer/gruplar');
}

export async function deleteGroup(formData) {
  const { supabase, tenant } = await ctx();
  if (!tenant) return;
  await supabase.from('influencer_groups').delete().eq('id', Number(formData.get('id')));
  revalidatePath('/influencer/gruplar');
  redirect('/influencer/gruplar');
}

// ---- Duyuru -----------------------------------------------------------------------------------

async function openCampaign(supabase, campaignId) {
  const { data: c } = await supabase.from('campaigns').select('*').eq('id', Number(campaignId)).maybeSingle();
  if (!c) return { error: 'Proje bulunamadı' };
  if (c.status !== 'open') return { error: 'Proje yayında değil; duyuru yalnız yayındaki proje için gönderilir' };
  return { campaign: c };
}

// Deneme: yalnız yazılan tek adrese gider, mükerrer engeline takılmaz, influencer listesine dokunmaz.
export async function sendAnnouncementTest({ campaignId, subject, intro, image, to }) {
  const { supabase, user, tenant } = await ctx();
  if (!tenant) return { error: 'Oturum yok ya da yetki yok' };
  if (!resendConfigured()) return { error: NO_KEY };
  const email = cleanEmail(to || user.email);
  if (!validEmail(email)) return { error: 'Geçerli bir e-posta adresi yaz' };
  const { data: c } = await supabase.from('campaigns').select('*').eq('id', Number(campaignId)).maybeSingle();
  if (!c) return { error: 'Proje bulunamadı' };

  const mail = buildAnnouncement({ campaign: c, subject, intro, image, name: 'Deneme', unsubUrl: unsubscribeUrl('deneme') });
  const res = await sendEmail({ to: email, subject: `[Deneme] ${mail.subject}`, html: mail.html, text: mail.text });
  await supabase.from('portal_email_log').insert({
    tenant_id: tenant, campaign_id: c.id, to_email: email, template: ANNOUNCE_TEST_TEMPLATE, subject: mail.subject,
    status: res.ok ? 'sent' : 'failed', error: res.ok ? null : res.error, provider_id: res.id || null,
    sent_by: user.id, sent_at: res.ok ? new Date().toISOString() : null,
  });
  return res.ok ? { ok: true, to: email } : { error: res.error };
}

// Bir parça alıcıya gönderir. Tarayıcı parçaları sırayla çağırır; her çağrı en çok CHUNK kişi.
// items: [{ id: influencer_id, group_id }] · dönen: { results: [{ id, email, name, status, error }], stop?, error? }
//   status: sent | failed | skipped (daha önce gönderilmiş / e-posta yok / e-posta istemiyor)
export async function sendAnnouncementChunk({ campaignId, batchId, subject, intro, image, items, confirmed }) {
  const { supabase, tenant } = await ctx();
  if (!tenant) return { error: 'Oturum yok ya da yetki yok', stop: true };
  if (confirmed !== true) return { error: 'Gönderim onaylanmadı', stop: true };
  if (!resendConfigured()) return { error: NO_KEY, stop: true };
  const { campaign, error } = await openCampaign(supabase, campaignId);
  if (error) return { error, stop: true };

  const batch = /^[0-9a-f-]{36}$/i.test(String(batchId || '')) ? batchId : randomUUID();
  const wanted = (Array.isArray(items) ? items : []).slice(0, CHUNK)
    .map((x) => ({ id: Number(x?.id), group_id: Number(x?.group_id) || null })).filter((x) => x.id > 0);
  if (!wanted.length) return { results: [] };

  const { data: people, error: pErr } = await supabase.from('influencers')
    .select('id,full_name,email,email_opt_out,unsubscribe_token').in('id', wanted.map((x) => x.id));
  if (pErr) return { error: pErr.message, stop: true };
  const byId = new Map((people || []).map((p) => [p.id, p]));

  const results = [];
  const sendable = [];
  for (const w of wanted) {
    const p = byId.get(w.id);
    if (!p) results.push({ id: w.id, status: 'skipped', error: 'Kayıt bulunamadı' });
    else if (!validEmail(p.email)) results.push({ id: p.id, name: p.full_name, email: p.email, status: 'skipped', error: 'Geçerli e-posta yok' });
    else if (p.email_opt_out) results.push({ id: p.id, name: p.full_name, email: p.email, status: 'skipped', error: 'E-posta almak istemiyor' });
    else sendable.push({ ...p, group_id: w.group_id });
  }

  const subj = buildAnnouncement({ campaign, subject, intro }).subject;
  // Kuyruğa ayır: daha önce bu proje için gönderilmiş/kuyruktaki adresler veritabanında elenir (tekil indeks).
  const claimed = [];
  const byGroup = new Map();
  for (const p of sendable) (byGroup.get(p.group_id) || byGroup.set(p.group_id, []).get(p.group_id)).push(p);
  for (const [groupId, list] of byGroup) {
    const { data, error: cErr } = await supabase.rpc('claim_campaign_announce', {
      p_campaign: campaign.id, p_group: groupId, p_batch: batch, p_subject: subj,
      p_recipients: list.map((p) => ({ influencer_id: p.id, email: cleanEmail(p.email) })),
    });
    if (cErr) return { error: cErr.message, stop: true, results };
    claimed.push(...(data || []));
  }
  const logByEmail = new Map(claimed.map((r) => [r.to_email, r.id]));

  let stop = null;
  let first = true;
  for (const p of sendable) {
    const email = cleanEmail(p.email);
    const logId = logByEmail.get(email);
    const base = { id: p.id, name: p.full_name, email };
    if (!logId) { results.push({ ...base, status: 'skipped', error: 'Bu proje bu adrese daha önce gönderilmiş' }); continue; }
    logByEmail.delete(email); // aynı parçada aynı adres ikinci kez gelirse atlanır

    let res;
    if (stop) res = { ok: false, error: `Gönderim durdu: ${stop}` };
    else {
      if (!first) await sleep(GAP_MS);
      first = false;
      const unsubUrl = unsubscribeUrl(p.unsubscribe_token);
      const mail = buildAnnouncement({ campaign, subject, intro, image, name: p.full_name, unsubUrl });
      res = await sendEmail({
        to: email, subject: mail.subject, html: mail.html, text: mail.text,
        headers: { 'List-Unsubscribe': `<${unsubUrl}>` },
        idempotencyKey: `announce-${campaign.id}-${logId}`,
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

// Sayfa kapanırsa 'kuyrukta' kalan satırlar o adresi kilitler; 10 dakikadan eskileri 'hata'ya çevirip serbest bırakır.
export async function releaseStuckAnnouncements(formData) {
  const { supabase, tenant } = await ctx();
  if (!tenant) return;
  const campaignId = Number(formData.get('campaign_id'));
  await supabase.from('portal_email_log')
    .update({ status: 'failed', error: 'Gönderim yarıda kaldı' })
    .eq('campaign_id', campaignId).eq('template', ANNOUNCE_TEMPLATE).eq('status', 'queued')
    .lt('created_at', new Date(Date.now() - 10 * 60 * 1000).toISOString());
  revalidatePath(`/influencer/projeler/${campaignId}/duyur`);
}
