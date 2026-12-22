'use server';
import { createClient } from '../../../lib/supabase/server';
import { revalidatePath } from 'next/cache';

const int = (v, lo, hi, def) => {
  const n = parseInt(v, 10);
  if (Number.isNaN(n)) return def;
  return Math.max(lo, Math.min(hi, n));
};

// Ürün bazlı hatırlatma ayarı. İndirim %40 tavanı (mağaza kuralı) DB check'iyle de korunur.
export async function saveProductCycle(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
  if (!t) return;
  const tenant = t.id;
  const pid = formData.get('product_id');
  const manualRaw = (formData.get('manual_days') || '').toString().trim();
  const manual = manualRaw === '' ? null : int(manualRaw, 5, 365, null);
  const patch = {
    enabled: formData.get('enabled') === 'on',
    manual_days: manual,
    discount_pct: int(formData.get('discount_pct'), 0, 40, 0),
    discount_step: int(formData.get('discount_step'), 1, 2, 2),
    lead_days: int(formData.get('lead_days'), 0, 30, 7),
    step2_after_days: int(formData.get('step2_after_days'), 2, 30, 7),
    updated_at: new Date().toISOString(),
  };
  // elle gün girildiyse kullanılan döngü hemen güncellensin (sync bir sonraki çalışmada yeniden hesaplar)
  if (manual) { patch.cycle_days = manual; patch.cycle_source = 'manuel'; }
  await supabase.from('lc_product_cycles').update(patch).eq('tenant_id', tenant).eq('product_id', pid);
  revalidatePath('/musteriler/otomasyon');
}

export async function saveLcSettings(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
  if (!t) return;
  const tenant = t.id;
  await supabase.from('lc_settings').upsert({
    tenant_id: tenant,
    auto_send: formData.get('auto_send') === 'on',
    daily_cap: int(formData.get('daily_cap'), 0, 5000, 150),
    min_gap_days: int(formData.get('min_gap_days'), 1, 60, 7),
    holdout_pct: int(formData.get('holdout_pct'), 0, 50, 10),
    winback_enabled: formData.get('winback_enabled') === 'on',
    second_order_enabled: formData.get('second_order_enabled') === 'on',
    second_order_days: int(formData.get('second_order_days'), 5, 60, 14),
    code_days: int(formData.get('code_days'), 3, 60, 14),
    pilot_emails: (formData.get('pilot_emails') || '').toString()
      .split(/[,\s;]+/).map((e) => e.trim().toLowerCase()).filter((e) => e.includes('@')).join(',') || null,
    updated_at: new Date().toISOString(),
  });
  revalidatePath('/musteriler/otomasyon');
}

async function tenantId(supabase) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
  return t ? t.id : null;
}

// Takvim: tek hatırlatmayı atla (bir daha planlanmaz — sync 'skipped' kaydı yeniden yazmaz)
export async function skipQueueItem(formData) {
  const supabase = createClient();
  const tenant = await tenantId(supabase);
  if (!tenant) return;
  await supabase.from('lc_queue').update({ status: 'skipped', reason: 'panelden atlandı', updated_at: new Date().toISOString() })
    .eq('tenant_id', tenant).eq('id', Number(formData.get('id'))).in('status', ['planned', 'failed']);
  revalidatePath('/musteriler/otomasyon');
}

// Takvim: N gün ertele (sync ertelenmiş tarihi korur)
export async function postponeQueueItem(formData) {
  const supabase = createClient();
  const tenant = await tenantId(supabase);
  if (!tenant) return;
  const id = Number(formData.get('id'));
  const days = int(formData.get('days'), 1, 30, 7);
  const { data: row } = await supabase.from('lc_queue').select('due_date,postponed_from,status')
    .eq('tenant_id', tenant).eq('id', id).single();
  if (!row || !['planned', 'failed'].includes(row.status)) return;
  const base = new Date(Math.max(new Date(row.due_date).getTime(), Date.now()));
  const due = new Date(base.getTime() + days * 86400000).toISOString().slice(0, 10);
  await supabase.from('lc_queue').update({
    due_date: due, postponed_from: row.postponed_from || row.due_date, status: 'planned',
    reason: `panelden ${days} gün ertelendi`, updated_at: new Date().toISOString(),
  }).eq('tenant_id', tenant).eq('id', id);
  revalidatePath('/musteriler/otomasyon');
}
