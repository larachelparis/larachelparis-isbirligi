import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';
import { answerQuestion } from '../../../lib/trendyol';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });

    const { id, text } = await req.json();
    const clean = (text || '').trim();
    if (clean.length < 10) return Response.json({ error: 'Yanıt en az 10 karakter olmalı.' }, { status: 400 });
    if (clean.length > 2000) return Response.json({ error: 'Yanıt 2000 karakteri aşamaz.' }, { status: 400 });

    const { data: q } = await supabase.from('questions').select('id,trendyol_question_id,status').eq('id', id).single();
    if (!q) return Response.json({ error: 'Soru bulunamadı' }, { status: 404 });
    if (q.status !== 'WAITING_FOR_ANSWER') return Response.json({ error: 'Bu soru zaten yanıtlanmış.' }, { status: 400 });

    await answerQuestion(q.trendyol_question_id, clean);
    await supabase.from('questions').update({ status: 'ANSWERED', answer_text: clean }).eq('id', id);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
