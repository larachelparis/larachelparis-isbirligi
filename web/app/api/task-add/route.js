import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';
import { notifyTaskAssigned } from '../../../lib/telegram';

export const maxDuration = 30;
export const dynamic = 'force-dynamic';

const norm = (s) => (s || '').toLocaleLowerCase('tr').trim();

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });

    const { title, detail, section, severity, assignees } = await req.json();
    const clean = (title || '').trim();
    if (!clean) return Response.json({ error: 'Görev başlığı boş.' }, { status: 400 });

    // isimden ekip üyesi eşleştir (ad veya ilk isim)
    const { data: team } = await supabase.from('team_members').select('id,name').eq('active', true);
    const ids = [];
    const matched = [];
    for (const a of (assignees || [])) {
      const key = norm(a);
      const m = (team || []).find((t) => norm(t.name) === key || norm(t.name).startsWith(key) || norm((t.name || '').split(' ')[0]) === key);
      if (m && !ids.includes(m.id)) { ids.push(m.id); matched.push(m.name); }
    }

    const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
    const sev = ['info', 'warning', 'critical'].includes(severity) ? severity : 'info';
    const { data: row, error } = await supabase.from('action_items').insert({
      tenant_id: t?.id, title: clean,
      detail: (detail || '').trim() || null,
      section: (section || '').trim() || 'Asistan',
      severity: sev, status: 'Yapılacak', done: false, manual: true,
      assignee_ids: ids.length ? ids : null,
    }).select('id').single();
    if (error) return Response.json({ error: error.message }, { status: 500 });

    let notified = 0;
    if (ids.length) notified = await notifyTaskAssigned({ supabase, memberIds: ids, title: clean, section: (section || '').trim() || 'Asistan', severity: sev, detail, isNew: true });

    return Response.json({ ok: true, id: row.id, assigneeNames: matched, notified });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
