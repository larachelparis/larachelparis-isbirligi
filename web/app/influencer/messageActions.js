'use server';
import { revalidatePath } from 'next/cache';
import { createClient } from '../../lib/supabase/server';

// Başvuru mesajlaşması — panel tarafı. Mesaj göndermek e-posta göndermez;
// e-posta bildirimi ChatBox'taki kutucuk + onayla applicationEmailActions.sendApplicationEmail('message') ile ayrıca gider.

const COLS = 'id,application_id,sender,body,attachments,created_at,read_at';

async function ctx() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return {};
  return { supabase, user };
}

export async function loadApplicationMessages(applicationId) {
  const { supabase } = await ctx();
  if (!supabase) return { error: 'Oturum yok ya da yetki yok' };
  const { data, error } = await supabase.from('application_messages').select(COLS)
    .eq('application_id', Number(applicationId)).order('id', { ascending: true });
  if (error) return { error: error.message };
  return { messages: data || [] };
}

export async function sendApplicationMessage({ applicationId, body, attachments = [] }) {
  const { supabase, user } = await ctx();
  if (!supabase) return { error: 'Oturum yok ya da yetki yok' };
  const text = String(body || '').trim();
  // Ekler veritabanında doğrulanır: yol bu başvurunun klasöründe mi, dosya yüklenmiş mi, boyut sınırda mı.
  let clean = [];
  if (Array.isArray(attachments) && attachments.length) {
    const { data, error } = await supabase.rpc('application_clean_attachments', { p_application: Number(applicationId), p: attachments });
    if (error) return { error: error.message };
    clean = data || [];
  }
  if (!text && !clean.length) return { error: 'Mesaj boş olamaz' };
  if (text.length > 4000) return { error: 'Mesaj en fazla 4000 karakter olabilir' };
  const { data: app } = await supabase.from('campaign_applications').select('id,tenant_id')
    .eq('id', Number(applicationId)).maybeSingle();
  if (!app) return { error: 'Başvuru bulunamadı' };
  const { data, error } = await supabase.from('application_messages')
    .insert({ tenant_id: app.tenant_id, application_id: app.id, sender: 'admin', body: text, attachments: clean, sent_by: user.id })
    .select(COLS).single();
  if (error) return { error: error.message };
  revalidatePath('/influencer/basvurular');
  return { ok: true, message: data };
}

// Kutu açılınca influencer'dan gelen okunmamış mesajları okundu işaretler.
export async function markApplicationMessagesRead(applicationId) {
  const { supabase } = await ctx();
  if (!supabase) return { error: 'Oturum yok ya da yetki yok' };
  const { error } = await supabase.from('application_messages').update({ read_at: new Date().toISOString() })
    .eq('application_id', Number(applicationId)).eq('sender', 'influencer').is('read_at', null);
  if (error) return { error: error.message };
  return { ok: true };
}
