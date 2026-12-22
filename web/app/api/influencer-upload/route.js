import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';

export const dynamic = 'force-dynamic';
export const maxDuration = 40;

function parseCSV(text) {
  const rows = []; let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}
// Yarım kalmış emoji (tek başına surrogate) ve NUL karakteri Postgres'te
// "invalid input syntax for type json" hatası verir — tüm metinlerden ayıkla.
const wf = (s) => String(s ?? '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]|\u0000/g, '');
// Primy dışa aktarımı sütun adlarını değiştirdi (eski: "Text 2", yeni: "Instagram takipçi") — ikisini de tanı.
const COLS = {
  id: ['Id'], sub: ['Submitted'], email: ['Email'], phone: ['Phone'], fn: ['First name'], ln: ['Last name'], msg: ['Message'],
  igh: ['Instagram', 'Text'], igf: ['Instagram takipçi', 'Text 2'], tth: ['Tiktok', 'Text 4'], ttf: ['Tiktok takipçi', 'Text 5'],
  yth: ['Youtube', 'Text 3'], ytf: ['Youtube takipçi', 'Text 8'],
  content: ['İçerik türü', 'Multiple choice'], skin: ['Cilt tipi', 'Multiple choice 2'], hair: ['Saç tipi', 'Multiple choice 4'],
  collab: ['İşbirliği şekli', 'Multiple choice 3'], num: ['İçerik paylaşma süresi', 'Number'],
  prev: ['Önceki kozmetik firmaları', 'Text 9'], wanted: ['Talep edilen ürünler', 'Text 10'], addr: ['Adres', 'Text 11'],
  // İçerik kullanım / reklam izni (eski "Multiple choice N" dışa aktarımlarında bu sorular yoktu)
  usage: ['Onay'], ads: ['Reklam onayı'],
};
const PERM_FIELDS = ['usage_permission', 'ads_permission'];
const numv = (s) => { const d = String(s || '').replace(/[^\d]/g, ''); return d ? parseInt(d, 10) : null; };
const clean = (s) => { const t = String(s || '').trim().replace(/^-+$/, '').trim(); return t || null; };
const handle = (s) => {
  s = String(s || '').trim(); if (!s || s === '-') return null;
  const m = s.match(/(?:instagram\.com|tiktok\.com)\/@?([A-Za-z0-9._]+)/);
  return m ? m[1] : s.replace(/^@/, '').slice(0, 60);
};

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });
    const form = await req.formData();
    const file = form.get('file');
    if (!file || typeof file === 'string') return Response.json({ error: 'CSV dosyası yok' }, { status: 400 });
    const text = (await file.text()).replace(/^﻿/, '');
    const rows = parseCSV(text);
    if (rows.length < 2) return Response.json({ error: 'Boş veya geçersiz CSV' }, { status: 400 });
    const head = rows[0].map((h) => h.trim().normalize('NFC'));
    const col = Object.fromEntries(Object.entries(COLS).map(([k, names]) => [k, names.map((n) => head.indexOf(n.normalize('NFC'))).find((i) => i >= 0) ?? -1]));
    if (col.id < 0 || col.email < 0) return Response.json({ error: 'CSV başlıkları tanınmadı (Id / Email sütunu yok)' }, { status: 400 });
    const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
    const tenant = t?.id;
    const g = (r, i) => (i >= 0 ? wf(r[i]) : '');
    const out = rows.slice(1).filter((r) => r.length > 3 && (g(r, col.email) || g(r, col.id))).map((r) => {
      let sub = null; const sd = new Date(g(r, col.sub)); if (!isNaN(sd)) sub = sd.toISOString();
      return {
        tenant_id: tenant, submission_id: clean(g(r, col.id)), submitted_at: sub,
        full_name: clean(`${g(r, col.fn)} ${g(r, col.ln)}`), email: clean(g(r, col.email)), phone: clean(g(r, col.phone)),
        ig_handle: handle(g(r, col.igh)), ig_followers: numv(g(r, col.igf)), tt_handle: handle(g(r, col.tth)), tt_followers: numv(g(r, col.ttf)),
        content_types: clean(g(r, col.content)), skin_types: clean(g(r, col.skin)), hair_types: clean(g(r, col.hair)),
        collab_model: clean(g(r, col.collab)), experience: numv(g(r, col.num)), message: wf((clean(g(r, col.msg)) || '').slice(0, 500)),
        prev_brands: clean(g(r, col.prev)), wanted_products: clean(g(r, col.wanted)),
        address: clean(g(r, col.addr)), yt_handle: clean(g(r, col.yth)), yt_followers: numv(g(r, col.ytf)),
        usage_permission: clean(g(r, col.usage))?.slice(0, 120) ?? null, ads_permission: clean(g(r, col.ads))?.slice(0, 120) ?? null,
      };
    });
    // Sadece YENİ başvuruları ekle — mevcutların üzerine yazma (istatistik/fotoğraf korunsun)
    // Supabase tek sorguda en çok 1000 satır döner — sayfalayarak hepsini al, yoksa eski kayıtlar tekrar eklenir.
    const existing = new Set();
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from('influencers').select('submission_id').order('submission_id').range(from, from + 999);
      if (error) return Response.json({ error: error.message }, { status: 500 });
      (data || []).forEach((x) => existing.add(x.submission_id));
      if (!data || data.length < 1000) break;
    }
    const seen = new Set();
    const fresh = out.filter((o) => o.submission_id && !existing.has(o.submission_id) && !seen.has(o.submission_id) && seen.add(o.submission_id));
    for (let i = 0; i < fresh.length; i += 500) {
      const { error } = await supabase.from('influencers').insert(fresh.slice(i, i + 500));
      if (error) return Response.json({ error: error.message }, { status: 500 });
    }
    // Mevcut kayıtlarda BOŞ kalan izin alanlarını CSV'den doldur. Yalnız null olan alan güncellenir:
    // portalda verilen (daha yeni) cevabın üzerine yazılmaz. Cevap çeşidi az olduğu için değer başına
    // toplu güncelleme yapılır (satır başına istek yok).
    const permFilled = new Set();
    for (const field of PERM_FIELDS) {
      const byVal = {};
      for (const o of out) if (o.submission_id && existing.has(o.submission_id) && o[field]) (byVal[o[field]] ||= []).push(o.submission_id);
      for (const [val, ids] of Object.entries(byVal)) {
        for (let i = 0; i < ids.length; i += 100) {
          const { data, error } = await supabase.from('influencers').update({ [field]: val })
            .in('submission_id', ids.slice(i, i + 100)).is(field, null).select('id');
          if (error) return Response.json({ error: error.message }, { status: 500 });
          (data || []).forEach((x) => permFilled.add(x.id));
        }
      }
    }
    // Son Primy CSV yükleme zamanını kaydet (yeni kayıt olmasa da — yükleme yapıldı)
    await supabase.from('app_meta').upsert({ tenant_id: tenant, key: 'primy_last_upload', value: new Date().toISOString() }, { onConflict: 'tenant_id,key' });
    return Response.json({ ok: true, count: fresh.length, skipped: out.length - fresh.length, permFilled: permFilled.size });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
