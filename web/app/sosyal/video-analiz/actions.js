'use server';
import { createClient } from '../../../lib/supabase/server';
import { revalidatePath } from 'next/cache';

// Data API'de bulunmayan alanlar buradan elle girilir (bitiş ekranı, kart,
// sabitlenmiş yorum, sözlü CTA). Puanlama bir sonraki çalıştırmada bunları kullanır.
export async function manuelAlanlar(formData) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const videoId = formData.get('video_id');
  if (!videoId) return;

  await supabase.from('yt_videos').update({
    has_end_screen: formData.get('has_end_screen') === 'on',
    has_card: formData.get('has_card') === 'on',
    has_spoken_cta: formData.get('has_spoken_cta') === 'on',
    pinned_comment: (formData.get('pinned_comment') || '').toString().trim() || null,
    manual_note: (formData.get('manual_note') || '').toString().trim() || null,
  }).eq('video_id', videoId);

  revalidatePath(`/sosyal/video-analiz/${videoId}`);
  revalidatePath('/sosyal/video-analiz');
}
