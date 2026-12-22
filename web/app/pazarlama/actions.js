'use server';
import { createClient } from '../../lib/supabase/server';
import { revalidatePath } from 'next/cache';

// Kampanyaya bağlı ürünler. AYRAÇ "|" — ürün adlarının İÇİNDE virgül olabiliyor
// (ör. "Normal, Kuru ve Hassas Ciltler İçin Temizleme Toniği"), virgül kullanmak adı bölerdi.
function urunler(formData) {
  const secili = formData.getAll('products').map((s) => s.toString().trim()).filter(Boolean);
  return secili.length ? secili.join('|') : null;
}

export async function addEvent(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { data: tenant } = await supabase.from('tenants').select('id').eq('owner_id', user.id).single();
  if (!tenant) return;

  const date = formData.get('date');
  const title = (formData.get('title') || '').toString().trim();
  if (!date || !title) return;

  // Bitiş tarihi opsiyonel; başlangıçtan önceyse yok sayılır (tek günlük olay gibi işlenir)
  const bitis = (formData.get('end_date') || '').toString().trim();
  const end_date = bitis && bitis >= date ? bitis : null;

  await supabase.from('events').insert({
    tenant_id: tenant.id,
    start_date: date,
    end_date,
    type: formData.get('type') || 'other',
    channel: (formData.get('channel') || '').toString().trim() || null,
    title,
    description: (formData.get('description') || '').toString().trim() || null,
    link: (formData.get('link') || '').toString().trim() || null,
    products: urunler(formData),
    source: 'manual',
  });

  revalidatePath('/pazarlama');
}

export async function updateEvent(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const id = formData.get('id');
  const date = (formData.get('date') || '').toString();
  const title = (formData.get('title') || '').toString().trim();
  if (!id || !date || !title) return;

  const bitis = (formData.get('end_date') || '').toString().trim();
  const end_date = bitis && bitis >= date ? bitis : null;

  await supabase.from('events').update({
    start_date: date,
    end_date,
    type: formData.get('type') || 'other',
    channel: (formData.get('channel') || '').toString().trim() || null,
    title,
    description: (formData.get('description') || '').toString().trim() || null,
    link: (formData.get('link') || '').toString().trim() || null,
    products: urunler(formData),
  }).eq('id', id);   // tenant kapsamı RLS ile korunur

  revalidatePath('/pazarlama');
}

export async function deleteEvent(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const id = formData.get('id');
  if (!id) return;
  await supabase.from('events').delete().eq('id', id);   // tenant kapsamı RLS ile korunur
  revalidatePath('/pazarlama');
}
