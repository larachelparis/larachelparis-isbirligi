import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';
import * as XLSX from 'xlsx';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

// HB satıcı paneli "Değerlendirmeler" Excel/CSV export'u -> reviews (source='hepsiburada').
// HB'de yorum API'si/scraping yok; manuel yükleme. Sütun adları esnek algılanır.
const norm = (s) => (s || '').toString().toLowerCase().replace(/i̇/g, 'i').trim();
const numTR = (v) => {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return v;
  let s = String(v).replace('%', '').trim();
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s.replace(/[^\d.\-]/g, ''));
  return Number.isFinite(n) ? n : null;
};
// Yaygın tarih formatları: 2026-07-09, 09.07.2026, 09/07/2026, 09-07-2026 (+ saat ops.)
const toISO = (s) => {
  const v = String(s || '').trim();
  let m = v.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}T00:00:00Z`;
  m = v.match(/(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}T00:00:00Z`;
  return null;
};
// Basit deterministik hash (aynı yorum tekrar yüklenince aynı review_id -> tekrar eklenmez)
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); };

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });
    const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
    const TENANT = t?.id;

    const form = await req.formData();
    const file = form.get('file');
    if (!file) return Response.json({ error: 'Dosya yok' }, { status: 400 });
    const buf = new Uint8Array(await file.arrayBuffer());
    const wb = XLSX.read(buf, { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { defval: null });
    if (!rows.length) return Response.json({ error: 'Tablo boş' }, { status: 400 });

    const cols = Object.keys(rows[0]);
    const find = (preds, avoid = []) => cols.find((c) => { const n = norm(c); return preds.some((p) => n.includes(p)) && !avoid.some((a) => n.includes(a)); });
    // Puan: "puan/yıldız/rating/star" — "tarih" olanı ele
    const cRating = find(['puan', 'yıldız', 'yildiz', 'rating', 'star', 'değerlendirme puan', 'degerlendirme puan'], ['tarih']);
    // Yorum: "yorum/comment/görüş" — yoksa "değerlendirme" (puan sütunu değilse)
    let cBody = find(['yorum', 'comment', 'görüş', 'gorus', 'müşteri değerlendirme', 'yazı', 'metin', 'mesaj', 'içerik']);
    if (!cBody) cBody = find(['değerlendirme', 'degerlendirme'], ['puan', 'tarih', 'sayı', 'adet']);
    const cProd = find(['ürün ad', 'urun ad', 'ürün', 'urun', 'product', 'ürün bilg']);
    const cDate = find(['tarih', 'date', 'zaman']);
    const cReviewer = find(['müşteri', 'musteri', 'kullanıcı', 'kullanici', 'ad soyad', 'isim', 'user', 'reviewer']);

    if (!cBody && !cRating) {
      return Response.json({ error: `Yorum/puan sütunu bulunamadı. Dosyadaki sütunlar: ${cols.join(', ').slice(0, 300)}` }, { status: 400 });
    }

    // Mevcut HB yorumları — tekrar eklememek için
    const { data: existing } = await supabase.from('reviews').select('review_id').eq('tenant_id', TENANT).eq('source', 'hepsiburada').limit(20000);
    const seen = new Set((existing || []).map((r) => r.review_id));

    const out = [];
    let ratingSum = 0, ratingN = 0;
    for (const row of rows) {
      const body = cBody ? (String(row[cBody] ?? '').trim().slice(0, 2000) || null) : null;
      let rating = cRating ? numTR(row[cRating]) : null;
      if (rating != null && rating > 5) rating = Math.round(rating / 2); // 10 üzerinden geldiyse 5'e indir
      const prod = cProd ? String(row[cProd] ?? '').trim().slice(0, 200) : null;
      const iso = cDate ? toISO(row[cDate]) : null;
      const reviewer = cReviewer ? String(row[cReviewer] ?? '').trim().slice(0, 120) || null : null;
      if (!body && rating == null) continue; // boş satır
      const rid = 'hb-' + hash(`${prod || ''}|${iso || ''}|${rating ?? ''}|${(body || '').slice(0, 120)}`);
      if (seen.has(rid)) continue; seen.add(rid);
      out.push({ tenant_id: TENANT, source: 'hepsiburada', review_id: rid, rating, body,
        reviewer, product_title: prod, created_at_review: iso });
      if (rating != null) { ratingSum += rating; ratingN++; }
    }
    if (!out.length) return Response.json({ error: 'Eklenecek yeni yorum yok (hepsi zaten yüklü veya boş).', total: rows.length, matched: 0 });

    for (let j = 0; j < out.length; j += 300) {
      await supabase.from('reviews').upsert(out.slice(j, j + 300), { onConflict: 'tenant_id,source,review_id', ignoreDuplicates: true });
    }
    return Response.json({ ok: true, total: rows.length, matched: out.length,
      cols: { ürün: cProd, puan: cRating, yorum: cBody, tarih: cDate }, avg: ratingN ? (ratingSum / ratingN).toFixed(2) : null });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
