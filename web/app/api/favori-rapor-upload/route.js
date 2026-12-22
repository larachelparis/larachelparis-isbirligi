import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';
import * as XLSX from 'xlsx';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const numTR = (v) => {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return v;
  let s = String(v).replace('%', '').trim();
  if (s === '' || s === '-') return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s.replace(/[^\d.\-]/g, ''));
  return Number.isFinite(n) ? n : null;
};
const norm = (s) => (s || '').toString().toLowerCase().replace(/i̇/g, 'i').trim();
const toISO = (s) => { const m = String(s || '').match(/(\d{2})-(\d{2})-(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/); return m ? `${m[3]}-${m[2]}-${m[1]}T${(m[4] || '00').padStart(2, '0')}:${m[5] || '00'}:00Z` : null; };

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
    const headers = Object.keys(rows[0]).map(norm);
    const has = (...ks) => ks.some((k) => headers.some((h) => h.includes(k)));
    const now = new Date().toISOString();

    // --- tip algıla ---
    let tip = null;
    if (has('kampanya adı')) tip = 'kampanya';
    else if (has('indirim adı')) tip = 'indirim';
    else if (has('kupon başlangıç') || has('kupon bilgileri')) tip = 'kupon';
    else if (has('hafta') && has('satıcı puanı')) tip = 'puan_ozet';
    else if (has('teslimat numarası') || has('olumsuz etkiler')) tip = 'satici_deg';
    else if (has('değerlendirme puanı') && has('yorum')) tip = 'urun_deg';
    else if (has('ortalama komisyon oranı') || (has('brüt sipariş aded') && has('iade oranı'))) tip = 'satis';
    else if (has('görüntülenme')) tip = 'favori';
    if (!tip) return Response.json({ error: `Rapor tipi anlaşılamadı. Sütunlar: ${Object.keys(rows[0]).join(', ').slice(0, 200)}` }, { status: 400 });

    const get = (row, ...keys) => { const k = Object.keys(row).find((h) => keys.some((kk) => norm(h).includes(kk))); return k ? row[k] : null; };

    // ürün eşleştirme
    let byBc = {}, byMc = {}, byTitle = {};
    const tnorm = (s) => (s || '').toString().toLowerCase().replace(/[^a-z0-9çğıöşü]/g, '');
    if (['satis', 'favori', 'urun_deg'].includes(tip)) {
      const { data: prods } = await supabase.from('products').select('id,barcode,trendyol_id,content_main_id,title');
      for (const p of (prods || [])) {
        if (p.barcode) byBc[String(p.barcode).trim()] = p.id;
        for (const m of [p.content_main_id, p.trendyol_id]) if (m) byMc[String(m).trim()] = p.id;
        if (p.title) byTitle[tnorm(p.title.split('/')[0]).slice(0, 22)] = p.id;
      }
    }
    const matchPid = (row) => byBc[String(get(row, 'barkod', 'barcode') ?? '').trim()] || byMc[String(get(row, 'model kod', 'stok kod') ?? '').trim()];
    const matchByTitle = (title, model) => byMc[String(model || '').trim()] || (() => { const n = tnorm((title || '').split('/')[0]).slice(0, 22); return Object.entries(byTitle).find(([k]) => n && (k.includes(n.slice(0, 18)) || n.includes(k.slice(0, 18))))?.[1]; })();

    let matched = 0;

    if (tip === 'favori') {
      for (const row of rows) {
        const pid = matchPid(row); if (!pid) continue;
        let conv = numTR(get(row, 'dönüş oran', 'donus oran', 'dönüşüm'));
        const cv = get(row, 'dönüş oran', 'donus oran', 'dönüşüm');
        if (conv != null && !String(cv ?? '').includes('%') && conv > 0 && conv <= 1) conv = conv * 100;
        const viewsTotal = Object.keys(row).find((h) => norm(h).includes('görüntülenme') && !norm(h).includes('satıcı') && !norm(h).includes('satici'));
        const viewsSeller = Object.keys(row).find((h) => norm(h).includes('görüntülenme') && (norm(h).includes('satıcı') || norm(h).includes('satici')));
        const patch = {
          ty_views: numTR(viewsTotal ? row[viewsTotal] : null), ty_seller_views: numTR(viewsSeller ? row[viewsSeller] : null),
          ty_add_to_cart: numTR(get(row, 'sepete eklenme', 'sepet')), ty_gross_orders: numTR(get(row, 'brüt sipariş', 'sipariş aded')),
          ty_conversion_rate: conv, ty_active_favorite: numTR(get(row, 'aktif favori')), ty_report_synced_at: now,
        };
        Object.keys(patch).forEach((k) => patch[k] == null && k !== 'ty_report_synced_at' && delete patch[k]);
        await supabase.from('products').update(patch).eq('id', pid); matched++;
      }
    } else if (tip === 'satis') {
      const REASONS = ['modelini beğenmedim', 'kusurlu ürün', 'yanlış ürün gönder', 'küçük geldi', 'büyük geldi', 'içerik bilgisi uyuşm', 'yanlış sipariş', 'kalitesini beğenmedim', 'tazmin', 'kargo teslimatı gecik', 'teslim edilemeyen'];
      for (const row of rows) {
        const pid = matchPid(row); if (!pid) continue;
        const reasons = Object.keys(row).filter((h) => REASONS.some((r) => norm(h).includes(r))).map((h) => [h, numTR(row[h]) || 0])
          .filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => `${x[0]} (${x[1]})`).join('; ');
        await supabase.from('products').update({
          ty_report_orders: numTR(get(row, 'brüt sipariş')), ty_report_net_units: numTR(get(row, 'net satış aded')),
          ty_net_revenue: numTR(get(row, 'net ciro')), ty_discount_amount: numTR(get(row, 'indirim tutarı')),
          ty_cancel_rate: numTR(get(row, 'iptal oranı')), ty_return_rate: numTR(get(row, 'iade oranı')),
          ty_actual_commission_rate: numTR(get(row, 'ortalama komisyon oranı')), ty_top_complaints: reasons || null, ty_sales_report_at: now,
        }).eq('id', pid); matched++;
      }
    } else if (tip === 'urun_deg') {
      // sadece YENİ yorumları ekle (eskileri silme); ürün puanı/sayısını güncelle
      const { data: existing } = await supabase.from('reviews').select('product_title,created_at_review,body').eq('tenant_id', TENANT).eq('source', 'trendyol').limit(20000);
      const seen = new Set((existing || []).map((r) => `${r.product_title}|${r.created_at_review}|${(r.body || '').slice(0, 60)}`));
      const out = []; const newPerPid = {}; const reportAvg = {}; let i = 0;
      for (const row of rows) {
        const rating = numTR(get(row, 'değerlendirme puanı'));
        const title = String(get(row, 'ürün bilgileri') || '').slice(0, 200); const model = get(row, 'model kod');
        const body = (get(row, 'yorum') || '').toString().slice(0, 2000) || null;
        const iso = toISO(get(row, 'değerlendirme tarih'));
        const pid = matchByTitle(title, model);
        if (pid) { const a = numTR(get(row, 'ortalama ürün puanı')); if (a) reportAvg[pid] = a; }
        const key = `${title}|${iso}|${(body || '').slice(0, 60)}`;
        if (seen.has(key)) continue; seen.add(key);
        out.push({ tenant_id: TENANT, source: 'trendyol', review_id: `ty-${iso || ''}-${i++}`, rating, body, product_title: title, created_at_review: iso, product_handle: model ? String(model) : null });
        if (pid) newPerPid[pid] = (newPerPid[pid] || 0) + 1;
      }
      for (let j = 0; j < out.length; j += 300) await supabase.from('reviews').insert(out.slice(j, j + 300));
      const pids = [...new Set([...Object.keys(newPerPid), ...Object.keys(reportAvg)])];
      const { data: cur } = pids.length ? await supabase.from('products').select('id,ty_review_count').in('id', pids) : { data: [] };
      const curMap = Object.fromEntries((cur || []).map((p) => [p.id, p.ty_review_count || 0]));
      for (const pid of pids) {
        const patch = { ty_reviews_synced_at: now };
        if (reportAvg[pid] != null) patch.ty_avg_rating = reportAvg[pid];
        if (newPerPid[pid]) patch.ty_review_count = (curMap[pid] || 0) + newPerPid[pid];
        await supabase.from('products').update(patch).eq('id', pid);
      }
      matched = out.length; // eklenen YENİ yorum sayısı
    } else if (tip === 'satici_deg') {
      const { data: existing } = await supabase.from('reviews').select('product_title,created_at_review,body').eq('tenant_id', TENANT).eq('source', 'trendyol_satici').limit(5000);
      const seen = new Set((existing || []).map((r) => `${r.product_title}|${r.created_at_review}|${(r.body || '').slice(0, 60)}`));
      const out = []; let i = 0;
      for (const row of rows) {
        const title = String(get(row, 'ürün bilgileri') || '').slice(0, 200);
        const body = (get(row, 'yorum') || '').toString().slice(0, 2000) || null;
        const iso = toISO(get(row, 'değerlendirme tarih'));
        const key = `${title}|${iso}|${(body || '').slice(0, 60)}`;
        if (seen.has(key)) continue; seen.add(key);
        out.push({ tenant_id: TENANT, source: 'trendyol_satici', review_id: `tys-${iso || ''}-${i++}`, rating: numTR(get(row, 'değerlendirme puanı')), body, negative_effects: (get(row, 'olumsuz etkiler') || '').toString().slice(0, 500) || null, product_title: title, created_at_review: iso });
      }
      if (out.length) await supabase.from('reviews').insert(out);
      matched = out.length;
    } else if (tip === 'puan_ozet') {
      const out = []; const seen = new Set();
      for (const row of rows) { const w = get(row, 'hafta'); if (!w || seen.has(w)) continue; seen.add(w); out.push({ tenant_id: TENANT, week: String(w), score: numTR(get(row, 'satıcı puanı')), captured_at: now }); }
      if (out.length) await supabase.from('seller_score_weekly').upsert(out, { onConflict: 'tenant_id,week' });
      matched = out.length;
    } else { // kampanya | indirim | kupon
      const seen = new Set(); const out = [];
      for (const row of rows) {
        let name = get(row, tip === 'kampanya' ? 'kampanya adı' : tip === 'indirim' ? 'indirim adı' : 'zzz');
        if (tip === 'kupon') name = `Kupon ${numTR(get(row, 'indirim tutarı')) || '?'}₺ / ${numTR(get(row, 'alt limit')) || 0}₺ üzeri`;
        if (!name) continue;
        const start = get(row, 'başlangıç');
        const key = `${tip}|${name}|${start}`; if (seen.has(key)) continue; seen.add(key);
        out.push({
          tenant_id: TENANT, kind: tip, name: String(name).slice(0, 200), start_date: start, end_date: get(row, 'bitiş'),
          status: get(row, 'durum'), detail: get(row, 'indirim detay', 'katılım koşul', 'kupon kapsam'), reward_product: get(row, 'ödül ürün'), scope: get(row, 'ürün kapsam'),
          products_count: numTR(get(row, 'eklenen ürün')), gross_orders: numTR(get(row, 'brüt sipariş')), gross_units: numTR(get(row, 'brüt satış')),
          gross_revenue: numTR(get(row, 'brüt ciro')), discount_amount: numTR(get(row, tip === 'kupon' ? 'harcanan bütçe' : 'indirim tutarı')), spend: numTR(get(row, 'harcanan bütçe')),
          roas: numTR(get(row, 'harcama getirisi')), avg_basket: numTR(get(row, 'ortalama sepet tutarı')), avg_qty: numTR(get(row, tip === 'kupon' ? 'sepetteki ortalama ürün' : 'ortalama sepet aded')),
          avg_price: numTR(get(row, 'ortalama satış fiyat')), seller_views: numTR(get(row, 'görüntülenme')), conversion_rate: numTR(get(row, 'dönüş oran')), captured_at: now,
        });
      }
      if (out.length) await supabase.from('promotions').upsert(out, { onConflict: 'tenant_id,kind,name,start_date' });
      matched = out.length;
    }

    const adlar = { favori: 'Favori & Görüntülenme', satis: 'Satış raporu', kampanya: 'Kampanya raporu', indirim: 'İndirim raporu', kupon: 'Kupon raporu', urun_deg: 'Ürün değerlendirmeleri', satici_deg: 'Satıcı değerlendirmeleri', puan_ozet: 'Satıcı puanı (haftalık)' };
    return Response.json({ ok: true, tip: adlar[tip], total: rows.length, matched });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
