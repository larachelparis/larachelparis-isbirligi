import * as XLSX from 'xlsx';
import { createClient } from '../../../../lib/supabase/server';
import { APP_STATUS, PAYMENT } from '../../portalLabels';
import { computeScores, LEVEL } from '../../scoring';
import { parseFilters, applyFilters, ageOf, followersOf } from '../filters';

export const dynamic = 'force-dynamic';

// Başvurular sayfasındaki filtrenin aynısıyla Excel (.xlsx) dışa aktarım.
// Veri RLS ile yalnız panel kullanıcısının kiracısından gelir; giriş yoksa boş döner.
export async function GET(req) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response('Giriş gerekli', { status: 401 });

  const sp = Object.fromEntries(new URL(req.url).searchParams.entries());
  const f = parseFilters(sp);
  const { data: all } = await supabase
    .from('campaign_applications')
    .select('*, campaigns(title,collab_type,delivery_days), influencers(id,full_name,email,phone,ig_handle,ig_followers,tt_handle,tt_followers,yt_handle,yt_followers,engagement_rate,worked,skin_types,hair_types,city,district,birthday,favorite)')
    .order('created_at', { ascending: false });
  const ids = (all || []).map((a) => a.id);
  const { data: dels } = ids.length
    ? await supabase.from('application_deliverables').select('application_id,url,publish_url,status,feedback,created_at').in('application_id', ids)
    : { data: [] };
  let unreadApps = new Set();
  if (f.mesaj && ids.length) {
    const { data: msgs } = await supabase.from('application_messages').select('application_id').eq('sender', 'influencer').is('read_at', null);
    unreadApps = new Set((msgs || []).map((m) => m.application_id));
  }

  const scores = computeScores(all || [], dels || []);
  const apps = applyFilters(all || [], f, { scores, unreadApps });
  const lastPub = new Map();
  for (const d of dels || []) if (d.publish_url) lastPub.set(d.application_id, d.publish_url);
  const day = (v) => (v ? new Date(v).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' }) : '');

  const rows = apps.map((a) => {
    const i = a.influencers || {};
    const s = scores.get(a.influencer_id) || {};
    return {
      'Ad soyad': i.full_name || '',
      'Proje': a.campaigns?.title || '',
      'Durum': APP_STATUS[a.status] || a.status,
      'Başvuru tarihi': day(a.created_at),
      'Seviye': LEVEL[s.level]?.label || '1. Seviye',
      'Puan': s.score ?? '',
      'Elit performans': s.elite ? 'Evet' : '',
      'Tamamlanan iş': s.done ?? 0,
      'Ort. içerik süresi (gün)': s.avgDays ?? '',
      'Favori': i.favorite ? 'Evet' : '',
      'İncelendi': a.reviewed_at ? day(a.reviewed_at) : '',
      'E-posta': i.email || '',
      'Telefon': a.phone_snapshot || i.phone || '',
      'Şehir': [i.city, i.district].filter(Boolean).join(' / '),
      'Yaş': ageOf(i.birthday) ?? '',
      'Cilt tipi': i.skin_types || '',
      'Saç tipi': i.hair_types || '',
      'Instagram': i.ig_handle || '',
      'IG takipçi': i.ig_followers ?? '',
      'TikTok': i.tt_handle || '',
      'TT takipçi': i.tt_followers ?? '',
      'YouTube': i.yt_handle || '',
      'YT takipçi': i.yt_followers ?? '',
      'En yüksek takipçi': followersOf(i) || '',
      'Etkileşim %': i.engagement_rate ?? '',
      'Daha önce çalışıldı': i.worked ? 'Evet' : '',
      'Ödeme': PAYMENT[a.payment_status] || '',
      'Ücret (TL)': a.fee_amount ?? '',
      'Kargo': [a.cargo_company, a.cargo_tracking].filter(Boolean).join(' '),
      'Shopify sipariş': a.shopify_order_name || '',
      'Yayın bağlantısı': lastPub.get(a.id) || '',
      'Adres': a.address_snapshot || '',
      'Başvuru notu': a.note || '',
      'İç not': a.admin_note || '',
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ 'Ad soyad': 'Bu filtrede başvuru yok' }]);
  ws['!cols'] = Object.keys(rows[0] || { a: 1 }).map((k) => ({ wch: Math.min(40, Math.max(10, k.length + 2)) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Başvurular');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="basvurular-${stamp}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
