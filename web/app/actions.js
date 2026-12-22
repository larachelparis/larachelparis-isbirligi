'use server';
import { createClient } from '../lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { notifyTaskAssigned } from '../lib/telegram';

export async function toggleActionItem(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const id = formData.get('id');
  const done = formData.get('done') === 'true';
  await supabase.from('action_items').update({ done: !done }).eq('id', id);
  revalidatePath('/');
}

export async function setActionItemStatus(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const id = formData.get('id');
  const status = (formData.get('status') || 'Yapılacak').toString();
  const allowed = ['Yapılacak', 'Devam ediyor', 'Tamamlandı', 'İptal'];
  const val = allowed.includes(status) ? status : 'Yapılacak';
  await supabase.from('action_items').update({ status: val, done: val === 'Tamamlandı' || val === 'Silindi' }).eq('id', id);
  revalidatePath('/');
}

export async function setBlogIdeaStatus(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const id = formData.get('id');
  const status = (formData.get('status') || 'Öneri').toString();
  const allowed = ['Öneri', 'Yazılıyor', 'Yayınlandı', 'İptal'];
  if (!allowed.includes(status)) return;
  await supabase.from('blog_ideas').update({ status }).eq('id', id);
  revalidatePath('/blog');
}

export async function setContentQuestionStatus(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const id = formData.get('id');
  const status = (formData.get('status') || 'Öneri').toString();
  const allowed = ['Öneri', 'Eklendi', 'İptal'];
  if (!allowed.includes(status)) return;
  await supabase.from('serp_questions').update({ status }).eq('id', id);
  revalidatePath('/icerik');
}

export async function setCogs(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const id = formData.get('id');
  const parse = (v) => { const s = (v || '').toString().replace(',', '.').trim(); if (s === '') return null; const n = Number(s); return Number.isFinite(n) ? n : null; };
  await supabase.from('products').update({ cogs: parse(formData.get('cogs')), cargo_cost: parse(formData.get('cargo')) }).eq('id', id);
  revalidatePath(`/urunler/${id}`);
}

export async function saveInfluencerLog(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const id = formData.get('id');
  const work_date = (formData.get('work_date') || '').toString() || null;
  const work_note = (formData.get('work_note') || '').toString().slice(0, 500) || null;
  const sent_products = (formData.get('sent_products') || '').toString().slice(0, 400) || null;
  const paidRaw = (formData.get('paid_amount') || '').toString().replace(/[^\d.,]/g, '').replace(',', '.').trim();
  const paid_amount = paidRaw === '' ? null : (Number.isFinite(Number(paidRaw)) ? Number(paidRaw) : null);
  const worked = !!(work_date || work_note || sent_products || paid_amount);
  await supabase.from('influencers').update({ worked, work_date, work_note, sent_products, paid_amount }).eq('id', id);
  revalidatePath('/influencer', 'layout');
}

export async function addInfluencerNote(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const influencer_id = formData.get('id');
  const work_date = (formData.get('work_date') || '').toString() || null;
  const note = (formData.get('work_note') || '').toString().slice(0, 500) || null;
  const sent_products = (formData.get('sent_products') || '').toString().slice(0, 400) || null;
  const paidRaw = (formData.get('paid_amount') || '').toString().replace(/[^\d.,]/g, '').replace(',', '.').trim();
  const paid_amount = paidRaw === '' ? null : (Number.isFinite(Number(paidRaw)) ? Number(paidRaw) : null);
  if (!note && !sent_products && !paid_amount && !work_date) return; // boş not ekleme
  const { data: inf } = await supabase.from('influencers').select('tenant_id').eq('id', influencer_id).single();
  await supabase.from('influencer_notes').insert({ tenant_id: inf?.tenant_id, influencer_id, work_date, note, sent_products, paid_amount });
  await supabase.from('influencers').update({ worked: true }).eq('id', influencer_id);
  revalidatePath('/influencer', 'layout');
}

export async function deleteInfluencerNote(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const note_id = formData.get('note_id');
  const influencer_id = formData.get('id');
  await supabase.from('influencer_notes').delete().eq('id', note_id);
  const { count } = await supabase.from('influencer_notes').select('*', { count: 'exact', head: true }).eq('influencer_id', influencer_id);
  if (!count) await supabase.from('influencers').update({ worked: false }).eq('id', influencer_id);
  revalidatePath('/influencer', 'layout');
}

export async function addInfluencerContent(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const influencer_id = formData.get('id');
  const url = (formData.get('url') || '').toString().trim().slice(0, 800);
  if (!/^https?:\/\//i.test(url)) return; // link şart
  const title = (formData.get('title') || '').toString().slice(0, 200) || null;
  const content_type = ['video', 'gorsel', 'klasor'].includes(formData.get('content_type')) ? formData.get('content_type') : 'video';
  const content_date = (formData.get('content_date') || '').toString() || null;
  const { data: inf } = await supabase.from('influencers').select('tenant_id').eq('id', influencer_id).single();
  await supabase.from('influencer_contents').insert({ tenant_id: inf?.tenant_id, influencer_id, url, title, content_type, content_date });
  revalidatePath('/influencer', 'layout');
}

export async function deleteInfluencerContent(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from('influencer_contents').delete().eq('id', formData.get('content_id'));
  revalidatePath('/influencer', 'layout');
}

export async function setInfluencerDriveFolder(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const url = (formData.get('drive_folder_url') || '').toString().trim().slice(0, 800);
  await supabase.from('influencers').update({ drive_folder_url: /^https?:\/\//i.test(url) ? url : null }).eq('id', formData.get('id'));
  revalidatePath('/influencer', 'layout');
}

export async function clearInfluencerLog(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from('influencers').update({ worked: false, work_date: null, work_note: null, sent_products: null, paid_amount: null }).eq('id', formData.get('id'));
  revalidatePath('/influencer', 'layout');
}

export async function deleteInfluencer(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from('influencers').delete().eq('id', formData.get('id'));
  revalidatePath('/influencer', 'layout');
}

// Influencer alanlarini elle duzenle (her kart). edited_at damgalar; manuel kayitsa manuel kalir.
const infInt = (v) => { const d = (v ?? '').toString().replace(/[^\d]/g, ''); return d === '' ? null : parseInt(d, 10); };
const infStr = (v, n = 300) => { const s = (v ?? '').toString().trim(); return s === '' ? null : s.slice(0, n); };
function influencerFields(formData) {
  return {
    full_name: infStr(formData.get('full_name'), 160),
    email: infStr(formData.get('email'), 160),
    phone: infStr(formData.get('phone'), 60),
    address: infStr(formData.get('address'), 400),
    ig_handle: infStr((formData.get('ig_handle') || '').toString().replace(/^@/, ''), 80),
    ig_followers: infInt(formData.get('ig_followers')),
    tt_handle: infStr((formData.get('tt_handle') || '').toString().replace(/^@/, ''), 80),
    tt_followers: infInt(formData.get('tt_followers')),
    yt_handle: infStr((formData.get('yt_handle') || '').toString().replace(/^@/, ''), 80),
    yt_followers: infInt(formData.get('yt_followers')),
    content_types: infStr(formData.get('content_types'), 300),
    skin_types: infStr(formData.get('skin_types'), 200),
    hair_types: infStr(formData.get('hair_types'), 200),
    collab_model: infStr(formData.get('collab_model'), 120),
    prev_brands: infStr(formData.get('prev_brands'), 400),
    wanted_products: infStr(formData.get('wanted_products'), 300),
  };
}

export async function updateInfluencer(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const id = formData.get('id');
  if (!id) return;
  await supabase.from('influencers')
    .update({ ...influencerFields(formData), edited_at: new Date().toISOString() })
    .eq('id', id);
  revalidatePath('/influencer', 'layout');
}

export async function toggleInfluencerPermission(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const confirmed = formData.get('confirmed') === 'true';
  await supabase.from('influencers')
    .update({ permission_confirmed: confirmed, permission_confirmed_at: confirmed ? new Date().toISOString() : null })
    .eq('id', formData.get('id'));
  revalidatePath('/influencer', 'layout');
}

export async function addInfluencerManual(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const f = influencerFields(formData);
  if (!f.full_name && !f.ig_handle) return; // en az ad ya da IG kullanici adi
  const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
  await supabase.from('influencers').insert({
    ...f, tenant_id: t?.id, manual: true, edited_at: new Date().toISOString(),
  });
  revalidatePath('/influencer', 'layout');
}

// ---- Ekip / görev atama / stratejik plan ----
async function tenantId(supabase) {
  const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
  return t?.id;
}
const auth = async () => { const s = createClient(); const { data: { user } } = await s.auth.getUser(); return user ? s : null; };

export async function setActionAssignee(formData) {
  const supabase = await auth(); if (!supabase) return;
  const raw = (formData.get('assignee_id') || '').toString();
  const assignee_id = raw === '' ? null : Number(raw);
  await supabase.from('action_items').update({ assignee_id }).eq('id', formData.get('id'));
  revalidatePath('/');
}

export async function setActionAssignees(formData) {
  const supabase = await auth(); if (!supabase) return;
  const id = formData.get('id');
  const raw = (formData.get('assignee_ids') || '').toString();
  const ids = raw ? raw.split(',').map(Number).filter((n) => Number.isFinite(n)) : [];
  const { data: prev } = await supabase.from('action_items').select('title,section,severity,detail,assignee_ids,status,done').eq('id', id).single();
  await supabase.from('action_items').update({ assignee_ids: ids.length ? ids : null }).eq('id', id);
  // yeni eklenen sorumlulara Telegram bildirimi (kapalı işlerde gönderme)
  const st = prev?.status || (prev?.done ? 'Tamamlandı' : 'Yapılacak');
  const added = ids.filter((n) => !((prev?.assignee_ids || []).map(Number).includes(n)));
  if (prev && added.length && (st === 'Yapılacak' || st === 'Devam ediyor')) {
    await notifyTaskAssigned({ supabase, memberIds: added, title: prev.title, section: prev.section, severity: prev.severity, detail: prev.detail, isNew: false });
  }
  revalidatePath('/');
}

export async function addActionItem(formData) {
  const supabase = await auth(); if (!supabase) return;
  const title = (formData.get('title') || '').toString().trim();
  if (!title) return;
  const sev = (formData.get('severity') || 'info').toString();
  const rawIds = (formData.get('assignee_ids') || '').toString();
  const ids = rawIds ? rawIds.split(',').map(Number).filter((n) => Number.isFinite(n)) : [];
  const section = (formData.get('section') || '').toString().trim() || 'Manuel';
  const detail = (formData.get('detail') || '').toString().trim() || null;
  const severity = ['info', 'warning', 'critical'].includes(sev) ? sev : 'info';
  await supabase.from('action_items').insert({
    tenant_id: await tenantId(supabase), title,
    section, detail, severity,
    status: 'Yapılacak', done: false, manual: true,
    assignee_ids: ids.length ? ids : null,
  });
  if (ids.length) await notifyTaskAssigned({ supabase, memberIds: ids, title, section, severity, detail, isNew: true });
  revalidatePath('/');
}

export async function deleteActionItem(formData) {
  const supabase = await auth(); if (!supabase) return;
  await supabase.from('action_items').update({ status: 'Silindi', done: true }).eq('id', formData.get('id'));
  revalidatePath('/');
}

export async function saveMediaCell(formData) {
  const supabase = await auth(); if (!supabase) return;
  const n = parseInt((formData.get('count') || '0').toString(), 10);
  const count = !Number.isFinite(n) || n < 0 ? 0 : n;
  await supabase.from('product_media_counts').upsert({
    product_id: formData.get('product_id'), column_id: Number(formData.get('column_id')),
    count, tenant_id: await tenantId(supabase),
  }, { onConflict: 'product_id,column_id' });
  revalidatePath('/medya');
}

export async function saveMediaPriority(formData) {
  const supabase = await auth(); if (!supabase) return;
  const priRaw = (formData.get('priority') || '').toString().trim();
  const priority = priRaw === '' ? null : (Number.isFinite(parseInt(priRaw, 10)) ? parseInt(priRaw, 10) : null);
  await supabase.from('product_media').upsert({
    product_id: formData.get('product_id'), tenant_id: await tenantId(supabase), priority, updated_at: new Date().toISOString(),
  }, { onConflict: 'product_id' });
  revalidatePath('/medya');
}

export async function addMediaColumn(formData) {
  const supabase = await auth(); if (!supabase) return;
  const label = (formData.get('label') || '').toString().trim();
  const grp = (formData.get('grp') || 'video').toString() === 'image' ? 'image' : 'video';
  if (!label) return;
  await supabase.from('media_columns').insert({ tenant_id: await tenantId(supabase), grp, label, sort_order: 99 });
  revalidatePath('/medya');
}

export async function deleteMediaColumn(formData) {
  const supabase = await auth(); if (!supabase) return;
  const id = Number(formData.get('id'));
  await supabase.from('product_media_counts').delete().eq('column_id', id);
  await supabase.from('media_columns').delete().eq('id', id);
  revalidatePath('/medya');
}

export async function addTeamMember(formData) {
  const supabase = await auth(); if (!supabase) return;
  const name = (formData.get('name') || '').toString().trim();
  if (!name) return;
  await supabase.from('team_members').insert({
    tenant_id: await tenantId(supabase), name,
    role: (formData.get('role') || '').toString().trim() || null,
    telegram_chat_id: (formData.get('telegram_chat_id') || '').toString().trim() || null,
    whatsapp_phone: (formData.get('whatsapp_phone') || '').toString().trim() || null,
  });
  revalidatePath('/ekip');
}

export async function updateTeamMember(formData) {
  const supabase = await auth(); if (!supabase) return;
  await supabase.from('team_members').update({
    name: (formData.get('name') || '').toString().trim(),
    role: (formData.get('role') || '').toString().trim() || null,
    telegram_chat_id: (formData.get('telegram_chat_id') || '').toString().trim() || null,
    whatsapp_phone: (formData.get('whatsapp_phone') || '').toString().trim() || null,
    active: formData.get('active') === 'on' || formData.get('active') === 'true',
  }).eq('id', formData.get('id'));
  revalidatePath('/ekip');
}

export async function deleteTeamMember(formData) {
  const supabase = await auth(); if (!supabase) return;
  await supabase.from('team_members').delete().eq('id', formData.get('id'));
  revalidatePath('/ekip');
}

export async function reorderTeam(formData) {
  const supabase = await auth(); if (!supabase) return;
  const ids = (formData.get('order') || '').toString().split(',').map(Number).filter(Number.isFinite);
  for (let i = 0; i < ids.length; i++) await supabase.from('team_members').update({ sort_order: i }).eq('id', ids[i]);
  revalidatePath('/ekip');
}

const parseIds = (raw) => { const s = (raw || '').toString(); const ids = s ? s.split(',').map(Number).filter(Number.isFinite) : []; return ids.length ? ids : null; };

export async function addPlanItem(formData) {
  const supabase = await auth(); if (!supabase) return;
  const title = (formData.get('title') || '').toString().trim();
  if (!title) return;
  await supabase.from('plan_items').insert({
    tenant_id: await tenantId(supabase), title,
    category: (formData.get('category') || '').toString().trim() || null,
    description: (formData.get('description') || '').toString().trim() || null,
    start_date: (formData.get('start_date') || '').toString() || null,
    end_date: (formData.get('end_date') || '').toString() || null,
    assignee_ids: parseIds(formData.get('assignee_ids')),
    status: (formData.get('status') || 'planlandi').toString(),
  });
  revalidatePath('/strateji');
}

export async function updatePlanItem(formData) {
  const supabase = await auth(); if (!supabase) return;
  await supabase.from('plan_items').update({
    title: (formData.get('title') || '').toString().trim(),
    category: (formData.get('category') || '').toString().trim() || null,
    description: (formData.get('description') || '').toString().trim() || null,
    start_date: (formData.get('start_date') || '').toString() || null,
    end_date: (formData.get('end_date') || '').toString() || null,
    assignee_ids: parseIds(formData.get('assignee_ids')),
    status: (formData.get('status') || 'planlandi').toString(),
  }).eq('id', formData.get('id'));
  revalidatePath('/strateji');
}

export async function deletePlanItem(formData) {
  const supabase = await auth(); if (!supabase) return;
  await supabase.from('plan_items').delete().eq('id', formData.get('id'));
  revalidatePath('/strateji');
}

export async function addRecurringTask(formData) {
  const supabase = await auth(); if (!supabase) return;
  const title = (formData.get('title') || '').toString().trim();
  if (!title) return;
  const period = (formData.get('period') || 'weekly').toString() === 'monthly' ? 'monthly' : 'weekly';
  const row = { tenant_id: await tenantId(supabase), title, period, assignee_ids: parseIds(formData.get('assignee_ids')) };
  if (period === 'monthly') row.monthday = Number(formData.get('monthday')) || 1;
  else row.weekday = Number(formData.get('weekday')) || 0;
  await supabase.from('recurring_tasks').insert(row);
  revalidatePath('/strateji');
}

export async function updateRecurringTask(formData) {
  const supabase = await auth(); if (!supabase) return;
  const period = (formData.get('period') || 'weekly').toString() === 'monthly' ? 'monthly' : 'weekly';
  const patch = { title: (formData.get('title') || '').toString().trim(), period, assignee_ids: parseIds(formData.get('assignee_ids')) };
  if (period === 'monthly') patch.monthday = Number(formData.get('monthday')) || 1;
  else patch.weekday = Number(formData.get('weekday')) || 0;
  await supabase.from('recurring_tasks').update(patch).eq('id', formData.get('id'));
  revalidatePath('/strateji');
}

export async function deleteRecurringTask(formData) {
  const supabase = await auth(); if (!supabase) return;
  await supabase.from('recurring_tasks').delete().eq('id', formData.get('id'));
  revalidatePath('/strateji');
}
