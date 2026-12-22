'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '../lib/supabase/server';

const TEXT_KEYS = [
  'phone', 'ig_handle', 'tt_handle', 'yt_handle', 'ig_followers', 'tt_followers', 'yt_followers',
  'city', 'district', 'address', 'birthday', 'experience', 'prev_brands', 'wanted_products',
];
// Çoklu seçim: hiçbiri işaretli değilse form alanı hiç gelmez; boş metin olarak yazılır.
const MULTI_KEYS = ['content_types', 'skin_types', 'hair_types', 'collab_model'];
const RADIO_KEYS = ['has_affiliate', 'usage_permission', 'ads_permission'];

function profilePayload(formData) {
  const p = {};
  for (const k of TEXT_KEYS) {
    if (formData.has(k)) p[k] = String(formData.get(k) || '').trim();
  }
  for (const k of MULTI_KEYS) p[k] = formData.getAll(k).map((v) => String(v).trim()).filter(Boolean).join(', ');
  for (const k of RADIO_KEYS) {
    if (formData.has(k)) p[k] = String(formData.get(k) || '').trim();
  }
  const full = [formData.get('first_name'), formData.get('last_name')].map((v) => String(v || '').trim()).filter(Boolean).join(' ');
  if (full) p.full_name = full;
  return p;
}

export async function saveProfile(_prev, formData) {
  const supabase = createClient();
  const { error } = await supabase.rpc('portal_update_profile', { p: profilePayload(formData) });
  if (error) return { error: error.message };
  revalidatePath('/profil');
  return { ok: true };
}

export async function register(_prev, formData) {
  const supabase = createClient();
  const p = profilePayload(formData);
  p.message = String(formData.get('message') || '').trim();
  p.kvkk = formData.get('kvkk') === 'on';
  const { error } = await supabase.rpc('portal_register', { p });
  if (error) return { error: error.message };
  redirect('/beklemede');
}

export async function applyToCampaign(_prev, formData) {
  const supabase = createClient();
  const id = Number(formData.get('campaign_id'));
  const { error } = await supabase.rpc('portal_apply', {
    p_campaign: id,
    p_note: String(formData.get('note') || '').trim() || null,
  });
  if (error) return { error: error.message };
  revalidatePath(`/proje/${id}`);
  revalidatePath('/basvurularim');
  return { ok: true };
}

export async function withdrawApplication(_prev, formData) {
  const supabase = createClient();
  const { error } = await supabase.rpc('portal_withdraw', { p_application: Number(formData.get('application_id')) });
  if (error) return { error: error.message };
  revalidatePath('/basvurularim');
  return { ok: true };
}

// Başvuru mesajlaşması: okuma panelden gelen mesajları okundu işaretler.
export async function loadMessages(applicationId) {
  const supabase = createClient();
  const { data, error } = await supabase.rpc('portal_messages', { p_application: Number(applicationId) });
  if (error) return { error: error.message };
  return { messages: data || [] };
}

export async function postMessage(applicationId, body, attachments = []) {
  const supabase = createClient();
  const text = String(body || '').trim();
  if (!text && !attachments?.length) return { error: 'Mesaj boş olamaz' };
  const { error } = await supabase.rpc('portal_send_message', {
    p_application: Number(applicationId), p_body: text, p_attachments: Array.isArray(attachments) ? attachments : [],
  });
  if (error) return { error: error.message };
  return loadMessages(applicationId);
}

// Ücretli projede fatura (PDF): dosya tarayıcıdan depoya yüklenir, burada başvuruya kaydedilir.
export async function addInvoice(applicationId, path, name) {
  const supabase = createClient();
  const { error } = await supabase.rpc('portal_add_invoice', { p_application: Number(applicationId), p_path: String(path), p_name: String(name || '') });
  if (error) return { error: error.message };
  revalidatePath('/basvurularim');
  return { ok: true };
}

// Doğrudan teklif yanıtı (kabul → onaylı başvuru, ret → iptal). E-posta gitmez.
export async function respondOffer(_prev, formData) {
  const supabase = createClient();
  const accept = formData.get('accept') === '1';
  const { error } = await supabase.rpc('portal_respond_offer', {
    p_application: Number(formData.get('application_id')),
    p_accept: accept,
    p_note: String(formData.get('note') || '').slice(0, 1000) || null,
  });
  if (error) return { error: error.message };
  revalidatePath('/basvurularim');
  revalidatePath('/');
  return { ok: true };
}

// Hesap silme talebi: ekip panelde onaylayınca hesap silinir. E-posta gitmez.
export async function requestDeletion(_prev, formData) {
  if (formData.get('confirm') !== '1') return { error: 'Devam etmek için onay kutusunu işaretle.' };
  const supabase = createClient();
  const { error } = await supabase.rpc('portal_request_deletion', { p_reason: String(formData.get('reason') || '').slice(0, 1000) || null });
  if (error) return { error: error.message };
  revalidatePath('/hesap-sil');
  return { ok: true };
}

export async function cancelDeletion() {
  const supabase = createClient();
  const { error } = await supabase.rpc('portal_cancel_deletion');
  if (error) return { error: error.message };
  revalidatePath('/hesap-sil');
  return { ok: true };
}

// Bildirim zili: sayfa açılınca tümünü okundu işaretler.
export async function markNotificationsRead() {
  const supabase = createClient();
  await supabase.rpc('portal_notifications_read');
  revalidatePath('/', 'layout');
}
