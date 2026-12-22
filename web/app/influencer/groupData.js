import { INFLUENCER_COLS } from './groupCriteria';

// Supabase tek sorguda en çok 1000 satır döner — sayfalayarak hepsini al.
// email_opt_out 0044 migration'ı ile gelir; migration uygulanmamışsa o sütunsuz devam eder.
export async function fetchInfluencers(supabase) {
  let cols = `${INFLUENCER_COLS},email_opt_out`;
  const list = [];
  for (let from = 0; ; from += 1000) {
    let { data, error } = await supabase.from('influencers').select(cols).order('id').range(from, from + 999);
    if (error && from === 0 && cols !== INFLUENCER_COLS) {
      cols = INFLUENCER_COLS;
      ({ data, error } = await supabase.from('influencers').select(cols).order('id').range(from, from + 999));
    }
    list.push(...(data || []));
    if (error || !data || data.length < 1000) break;
  }
  return list;
}

// Gruplar + elle ekleme/çıkarma satırları. missing: 0044 migration'ı henüz uygulanmamış.
export async function fetchGroups(supabase) {
  const { data: groups, error } = await supabase.from('influencer_groups').select('*').order('name');
  if (error) return { groups: [], members: [], missing: true };
  const members = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase.from('influencer_group_members').select('group_id,influencer_id,mode').order('group_id').order('influencer_id').range(from, from + 999);
    members.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return { groups: groups || [], members, missing: false };
}

export const MIGRATION_NOTE = 'Grup tabloları veritabanında yok: db/migrations/0044_influencer_groups_announce.sql henüz uygulanmamış.';
