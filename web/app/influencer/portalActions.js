'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '../../lib/supabase/server';
import { APP_STATUSES, PAYMENT_STATUSES } from './portalLabels';
import { CTA_GOALS } from './scriptTemplate';

// Influencer portalının (isbirligi.mineaderm.com) yönetim aksiyonları.
// Hiçbiri e-posta göndermez: bildirimler ayrı, elle onaylı gönderim adımıyla çıkar.

async function ctx() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return {};
  const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
  return { supabase, tenant: t?.id };
}

const text = (fd, k, max = 4000) => {
  const v = String(fd.get(k) || '').trim().slice(0, max);
  return v || null;
};
const num = (fd, k) => {
  const raw = String(fd.get(k) || '').replace(',', '.').trim();
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const int = (fd, k) => {
  const n = num(fd, k);
  return n == null ? null : Math.round(n);
};

// Gönderilecek ürünler. Yeni biçim: [{ title, variant_id, product_id, variant_title, sku, qty }]
// (Shopify siparişine satır olarak eklenir). Eski kayıtlar yalnız { title } taşır ve geçerlidir.
// Formda ürün alanı hiç yoksa (Shopify listesi alınamadıysa) undefined döner → kayıtlı ürünler korunur.
const GID = { variant: /^gid:\/\/shopify\/ProductVariant\/\d+$/, product: /^gid:\/\/shopify\/Product\/\d+$/ };
function campaignProducts(fd) {
  if (fd.has('products_json')) {
    let arr = [];
    try { arr = JSON.parse(String(fd.get('products_json') || '[]')); } catch { arr = []; }
    if (!Array.isArray(arr)) arr = [];
    return arr.slice(0, 30).map((p) => {
      const title = String(p?.title || '').trim().slice(0, 200);
      if (!title) return null;
      if (!GID.variant.test(String(p.variant_id || ''))) return { title };
      const qty = Math.max(1, Math.min(20, Math.round(Number(p.qty) || 1)));
      return {
        title,
        variant_id: String(p.variant_id),
        product_id: GID.product.test(String(p.product_id || '')) ? String(p.product_id) : null,
        variant_title: p.variant_title ? String(p.variant_title).slice(0, 120) : null,
        sku: p.sku ? String(p.sku).slice(0, 80) : null,
        qty,
      };
    }).filter(Boolean);
  }
  if (fd.has('products')) {
    return String(fd.get('products') || '').split(',').map((s) => s.trim()).filter(Boolean).map((title) => ({ title }));
  }
  return undefined;
}

const SCRIPT_KEYS = ['hook_options', 'hold', 'cta', 'cta_goals', 'welcome_message'];

function campaignFields(fd) {
  const collab = fd.get('collab_type') === 'paid' ? 'paid' : 'barter';
  const products = campaignProducts(fd);
  return {
    title: text(fd, 'title', 160),
    cover_image: text(fd, 'cover_image', 500),
    summary: text(fd, 'summary', 400),
    collab_type: collab,
    fee_amount: collab === 'paid' ? num(fd, 'fee_amount') : null,
    products,
    product_value: num(fd, 'product_value'),
    platforms: fd.getAll('platforms').map(String),
    content_types: fd.getAll('content_types').map(String),
    video_seconds_min: int(fd, 'video_seconds_min'),
    video_seconds_max: int(fd, 'video_seconds_max'),
    content_count: int(fd, 'content_count') || 1,
    delivery_days: int(fd, 'delivery_days'),
    apply_deadline: text(fd, 'apply_deadline', 10),
    quota: int(fd, 'quota'),
    min_followers: int(fd, 'min_followers'),
    skin_types: text(fd, 'skin_types', 200),
    hair_types: text(fd, 'hair_types', 200),
    cities: text(fd, 'cities', 200),
    brief: text(fd, 'brief'),
    dos: text(fd, 'dos'),
    donts: text(fd, 'donts'),
    hashtags: text(fd, 'hashtags', 500),
    hook_options: text(fd, 'hook_options', 3000),
    hold: text(fd, 'hold', 3000),
    cta: text(fd, 'cta', 500),
    welcome_message: text(fd, 'welcome_message', 2000),
    cta_goals: fd.getAll('cta_goals').map(String).filter((g) => CTA_GOALS.includes(g)),
    usage_ads: fd.get('usage_ads') === 'on',
    wants_spark_code: fd.get('wants_spark_code') === 'on',
    wants_ig_partnership: fd.get('wants_ig_partnership') === 'on',
    updated_at: new Date().toISOString(),
  };
}

// Yeni proje taslak olarak doğar; yayınlamak ayrı bir adımdır.
export async function saveCampaign(formData) {
  const { supabase, tenant } = await ctx();
  if (!supabase) return;
  const f = campaignFields(formData);
  if (!f.title) return;
  const id = Number(formData.get('id')) || null;
  const write = (row) => (id
    ? supabase.from('campaigns').update(row).eq('id', id)
    : supabase.from('campaigns').insert({ ...row, tenant_id: tenant, status: 'draft' }));
  const { error } = await write(f);
  // Senaryo/karşılama kolonları (0053/0054) henüz yoksa projenin geri kalanı yine kaydedilsin.
  if (error && SCRIPT_KEYS.some((k) => String(error.message || '').includes(`'${k}'`))) {
    const rest = { ...f };
    for (const k of SCRIPT_KEYS) delete rest[k];
    await write(rest);
  }
  revalidatePath('/influencer/projeler');
  redirect('/influencer/projeler');
}

export async function duplicateCampaign(formData) {
  const { supabase } = await ctx();
  if (!supabase) return;
  const { data: c } = await supabase.from('campaigns').select('*').eq('id', Number(formData.get('id'))).single();
  if (!c) return;
  const { id, created_at, updated_at, published_at, closed_at, ...rest } = c;
  await supabase.from('campaigns').insert({ ...rest, title: `${c.title} (kopya)`, status: 'draft', apply_deadline: null });
  revalidatePath('/influencer/projeler');
}

export async function setCampaignStatus(formData) {
  const { supabase } = await ctx();
  if (!supabase) return;
  const status = String(formData.get('status'));
  if (!['draft', 'open', 'closed'].includes(status)) return;
  const now = new Date().toISOString();
  const patch = { status, updated_at: now };
  if (status === 'open') { patch.published_at = now; patch.closed_at = null; }
  if (status === 'closed') patch.closed_at = now;
  await supabase.from('campaigns').update(patch).eq('id', Number(formData.get('id')));
  revalidatePath('/influencer', 'layout');
}

// Projeyi tamamen siler: yalnız TASLAK proje. Başvurular, içerik kayıtları ve mesajlar
// veritabanında cascade ile, mesaj ekleri depodan burada silinir. Influencer kayıtları ve
// Shopify'da açılmış siparişler silinmez; e-posta kayıtlarında proje bağı boşa düşer.
export async function deleteCampaign({ id }) {
  const { supabase } = await ctx();
  if (!supabase) return { error: 'Oturum yok ya da yetki yok' };
  const cid = Number(id);
  const { data: c } = await supabase.from('campaigns').select('id,status,title').eq('id', cid).maybeSingle();
  if (!c) return { error: 'Proje bulunamadı' };
  if (c.status !== 'draft') return { error: 'Yalnız taslaktaki proje silinebilir. Önce “Taslağa al”.' };

  const { data: apps } = await supabase.from('campaign_applications').select('id').eq('campaign_id', cid);
  for (const a of apps || []) {
    const { data: files } = await supabase.storage.from('application-files').list(String(a.id), { limit: 1000 });
    const paths = (files || []).map((f) => `${a.id}/${f.name}`);
    if (paths.length) {
      const { error } = await supabase.storage.from('application-files').remove(paths);
      if (error) return { error: `Dosyalar silinemedi: ${error.message}` };
    }
  }

  const { data: gone, error } = await supabase.from('campaigns').delete().eq('id', cid).eq('status', 'draft').select('id');
  if (error) return { error: error.message };
  if (!gone?.length) return { error: 'Proje silinemedi (taslakta değil ya da yetki yok)' };
  revalidatePath('/influencer/projeler');
  revalidatePath('/influencer/basvurular');
  return { ok: true };
}

export async function setApplicationStatus(formData) {
  const { supabase } = await ctx();
  if (!supabase) return;
  const status = String(formData.get('status'));
  if (!APP_STATUSES.includes(status)) return;
  const now = new Date().toISOString();
  const patch = { status, updated_at: now };
  if (['approved', 'waitlist', 'rejected'].includes(status)) { patch.decided_at = now; patch.reviewed_at = now; }
  if (status === 'shipped') patch.shipped_at = now;
  if (status === 'delivered') patch.delivered_at = now;
  const id = Number(formData.get('id'));
  const { data: app } = await supabase.from('campaign_applications').update(patch).eq('id', id).select('id,tenant_id').maybeSingle();
  if (app) await recordDeliverable(supabase, app, status, formData);
  revalidatePath('/influencer/basvurular');
}

const httpUrl = (v) => {
  const u = String(v || '').trim().slice(0, 1000);
  return /^https?:\/\/\S+$/i.test(u) ? u : null;
};

// İçerik kayıtları (application_deliverables): "İçerik geldi"de içerik bağlantısı,
// "İçerik onaylandı"da onay, "Yayınlandı"da yayın bağlantısı. Bağlantı isteğe bağlıdır.
async function recordDeliverable(supabase, app, status, formData) {
  const now = new Date().toISOString();
  const { data: last } = await supabase.from('application_deliverables').select('id,status')
    .eq('application_id', app.id).order('id', { ascending: false }).limit(1).maybeSingle();
  if (status === 'content_submitted') {
    const url = httpUrl(formData.get('content_url'));
    // Şeritten bağlantısız tıklama, bekleyen içerik kaydı varken yenisini açmaz.
    if (!url && last?.status === 'submitted') return;
    await supabase.from('application_deliverables').insert({ tenant_id: app.tenant_id, application_id: app.id, url, status: 'submitted' });
  } else if (status === 'content_approved' && last) {
    await supabase.from('application_deliverables').update({ status: 'approved', reviewed_at: now }).eq('id', last.id);
  } else if (status === 'published') {
    const url = httpUrl(formData.get('publish_url'));
    if (last) await supabase.from('application_deliverables').update({ status: 'published', ...(url ? { publish_url: url } : {}), reviewed_at: last.status === 'published' ? undefined : now }).eq('id', last.id);
    else await supabase.from('application_deliverables').insert({ tenant_id: app.tenant_id, application_id: app.id, publish_url: url, status: 'published', reviewed_at: now });
  }
}

// Revizyon: durumu "Revizyon istendi" yapar, istenen düzenlemeyi son içerik kaydına yazar.
// E-posta ayrıca (applicationEmailActions.sendApplicationEmail, kind 'revision') gönderilir.
export async function requestRevision({ applicationId, feedback }) {
  const { supabase } = await ctx();
  if (!supabase) return { error: 'Oturum yok ya da yetki yok' };
  const note = String(feedback || '').trim().slice(0, 3000);
  if (!note) return { error: 'İstenen düzenlemeleri yaz' };
  const id = Number(applicationId);
  const now = new Date().toISOString();
  const { data: app, error } = await supabase.from('campaign_applications')
    .update({ status: 'revision', updated_at: now }).eq('id', id).select('id,tenant_id').maybeSingle();
  if (error || !app) return { error: error?.message || 'Başvuru bulunamadı' };
  const { data: last } = await supabase.from('application_deliverables').select('id')
    .eq('application_id', id).order('id', { ascending: false }).limit(1).maybeSingle();
  if (last) await supabase.from('application_deliverables').update({ status: 'revision', feedback: note, reviewed_at: now }).eq('id', last.id);
  else await supabase.from('application_deliverables').insert({ tenant_id: app.tenant_id, application_id: id, status: 'revision', feedback: note, reviewed_at: now });
  revalidatePath('/influencer/basvurular');
  return { ok: true };
}

// Favori (kişi düzeyinde) ve "incelendi" (başvuru düzeyinde) işaretleri. E-posta yok.
export async function toggleFavorite(formData) {
  const { supabase } = await ctx();
  if (!supabase) return;
  const on = String(formData.get('on')) === '1';
  await supabase.from('influencers').update({ favorite: on }).eq('id', Number(formData.get('influencer_id')));
  revalidatePath('/influencer', 'layout');
}

export async function toggleReviewed(formData) {
  const { supabase } = await ctx();
  if (!supabase) return;
  const on = String(formData.get('on')) === '1';
  await supabase.from('campaign_applications').update({ reviewed_at: on ? new Date().toISOString() : null }).eq('id', Number(formData.get('id')));
  revalidatePath('/influencer/basvurular');
}

// Toplu işlem: seçili başvurulara karar ya da işaret. Karar yalnız henüz karar aşamasındaki
// (Başvurdu / Yedekte) başvurulara uygulanır; ilerlemiş işler geri çekilmez.
// E-posta göndermez, sipariş açmaz — onay e-postası her kartta ayrıca önizlenip gönderilir.
const BULK_OPS = ['approved', 'waitlist', 'rejected', 'reviewed', 'unreviewed', 'favorite', 'unfavorite', 'delete'];
export async function bulkApplications({ ids, op }) {
  const { supabase } = await ctx();
  if (!supabase) return { error: 'Oturum yok ya da yetki yok' };
  if (!BULK_OPS.includes(op)) return { error: 'Geçersiz işlem' };
  const list = [...new Set((ids || []).map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 500);
  if (!list.length) return { error: 'Başvuru seçilmedi' };
  const now = new Date().toISOString();
  let res;
  if (['approved', 'waitlist', 'rejected'].includes(op)) {
    res = await supabase.from('campaign_applications')
      .update({ status: op, decided_at: now, reviewed_at: now, updated_at: now })
      .in('id', list).in('status', ['applied', 'waitlist']).select('id');
  } else if (op === 'delete') {
    // Kalıcı silme: mesajlar, içerik teslimleri, faturalar ve bildirimler de silinir (FK cascade);
    // e-posta kayıtları kalır (application_id null olur). Shopify siparişine dokunulmaz.
    res = await supabase.from('campaign_applications').delete().in('id', list).select('id');
  } else if (op === 'reviewed' || op === 'unreviewed') {
    res = await supabase.from('campaign_applications').update({ reviewed_at: op === 'reviewed' ? now : null }).in('id', list).select('id');
  } else {
    const { data: rows } = await supabase.from('campaign_applications').select('influencer_id').in('id', list);
    const infIds = [...new Set((rows || []).map((r) => r.influencer_id).filter(Boolean))];
    res = infIds.length
      ? await supabase.from('influencers').update({ favorite: op === 'favorite' }).in('id', infIds).select('id')
      : { data: [] };
  }
  if (res.error) return { error: res.error.message };
  revalidatePath('/influencer', 'layout');
  return { ok: true, changed: res.data?.length || 0, asked: list.length };
}

export async function saveApplicationAdmin(formData) {
  const { supabase } = await ctx();
  if (!supabase) return;
  // Kart parçalı formlar gönderir (kargo ayrı, ödeme/not ayrı): yalnız formda olan alan güncellenir.
  const pay = String(formData.get('payment_status') || '');
  const patch = { updated_at: new Date().toISOString() };
  if (formData.has('admin_note')) patch.admin_note = text(formData, 'admin_note', 2000);
  if (formData.has('cargo_company')) patch.cargo_company = text(formData, 'cargo_company', 60);
  if (formData.has('cargo_tracking')) patch.cargo_tracking = text(formData, 'cargo_tracking', 60);
  if (PAYMENT_STATUSES.includes(pay)) {
    patch.payment_status = pay;
    patch.paid_at = pay === 'paid' ? new Date().toISOString() : null;
  }
  await supabase.from('campaign_applications').update(patch).eq('id', Number(formData.get('id')));
  revalidatePath('/influencer/basvurular');
}

// Portala yeni kayıt olan kişiyi engelle (onay + isteğe bağlı onay e-postası: approvalActions.js).
export async function setPortalStatus(formData) {
  const { supabase } = await ctx();
  if (!supabase) return;
  const status = String(formData.get('status'));
  if (!['active', 'blocked', 'pending'].includes(status)) return;
  await supabase.from('influencers').update({ portal_status: status }).eq('id', Number(formData.get('id')));
  revalidatePath('/influencer/basvurular');
}

// Doğrudan teklif: portal üyesi bir kişiyi projeye davet eder. Başvuru "offered" durumunda açılır,
// kişi portalda kabul ederse "approved"a geçer. E-posta GİTMEZ; kişi portal zilinde ve yazışmada görür.
export async function sendOffer(_prev, formData) {
  const { supabase } = await ctx();
  if (!supabase) return { error: 'Oturum yok' };
  const { data: { user } } = await supabase.auth.getUser();
  const influencerId = Number(formData.get('influencer_id'));
  const campaignId = Number(formData.get('campaign_id'));
  const message = text(formData, 'message', 2000);
  if (!influencerId || !campaignId) return { error: 'Proje seç.' };

  const { data: inf } = await supabase.from('influencers')
    .select('id,full_name,address,phone,portal_status,auth_user_id').eq('id', influencerId).maybeSingle();
  if (!inf) return { error: 'Kişi bulunamadı.' };
  if (inf.portal_status !== 'active' || !inf.auth_user_id) return { error: 'Bu kişinin onaylı portal hesabı yok; teklifi göremez.' };
  const { data: c } = await supabase.from('campaigns').select('id,tenant_id,status,title,collab_type,fee_amount').eq('id', campaignId).maybeSingle();
  if (!c || c.status === 'draft') return { error: 'Taslak projeye teklif gönderilemez; önce yayınla.' };
  const { data: existing } = await supabase.from('campaign_applications').select('id,status').eq('campaign_id', c.id).eq('influencer_id', inf.id).maybeSingle();
  if (existing) return { error: 'Bu kişinin bu projede zaten bir başvurusu/teklifi var.' };

  const paid = c.collab_type === 'paid';
  const fee = paid ? (num(formData, 'fee_amount') ?? c.fee_amount ?? null) : null;
  const now = new Date().toISOString();
  const { data: app, error } = await supabase.from('campaign_applications').insert({
    tenant_id: c.tenant_id, campaign_id: c.id, influencer_id: inf.id, status: 'offered', offered_at: now,
    address_snapshot: inf.address || null, phone_snapshot: inf.phone || null,
    fee_amount: fee, payment_status: paid ? 'pending' : 'none',
  }).select('id').single();
  if (error) return { error: /offered/.test(error.message) ? 'Teklif durumu veritabanında yok (migration 0054 uygulanmalı).' : error.message };
  if (message) {
    await supabase.from('application_messages').insert({ tenant_id: c.tenant_id, application_id: app.id, sender: 'admin', body: message, sent_by: user?.id || null });
  }
  revalidatePath('/influencer/basvurular');
  revalidatePath('/influencer', 'layout');
  return { ok: true, text: `Teklif gönderildi: ${c.title}. Kişi portaldaki bildirimlerde görecek (e-posta gitmedi).` };
}

// Hesap silme talepleri (portal → panel onayı). Onay geri alınamaz: kişisel veriler silinir, giriş hesabı kapanır.
export async function decideDeletion(_prev, formData) {
  const { supabase } = await ctx();
  if (!supabase) return { error: 'Oturum yok' };
  const approve = String(formData.get('decision')) === 'approve';
  const note = String(formData.get('note') || '').trim().slice(0, 1000) || null;
  const { error } = await supabase.rpc(approve ? 'panel_approve_deletion' : 'panel_reject_deletion', {
    p_id: Number(formData.get('id')), p_note: note,
  });
  if (error) return { error: error.message };
  revalidatePath('/influencer', 'layout');
  return { ok: true, approve };
}