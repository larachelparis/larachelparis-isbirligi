'use server';
import { createClient } from '../../lib/supabase/server';
import { revalidatePath } from 'next/cache';

export async function updateLastPost(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const id = formData.get('id');
  const date = formData.get('date');
  if (!id || !date) return;
  await supabase.from('social_accounts').update({ last_post_date: date }).eq('id', id);
  revalidatePath('/sosyal');
}
