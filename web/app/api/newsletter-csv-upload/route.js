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
const hasPhone = (s) => { const t = String(s || '').replace(/[^\d]/g, ''); return t.length >= 7; };
const isSub = (s) => /^(yes|true|subscribed|1|evet)$/i.test(String(s || '').trim());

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

    const head = rows[0].map((h) => h.trim());
    const find = (re) => head.findIndex((h) => re.test(h));
    const iEmail = find(/^email$/i);
    const iPhone = find(/^(phone|telefon)$/i);
    const iEmailSub = find(/email.*(marketing|subscription|consent)/i);
    if (iEmail < 0) return Response.json({ error: 'CSV\'de "Email" sütunu yok. Shopify → Müşteriler → Dışa aktar dosyasını yükle.' }, { status: 400 });

    let total = 0, subscribers = 0, phone = 0, phoneAll = 0;
    for (const r of rows.slice(1)) {
      if (r.length < 2 || !String(r[iEmail] || '').includes('@')) continue;
      total++;
      const subscribed = iEmailSub >= 0 ? isSub(r[iEmailSub]) : true;
      const ph = iPhone >= 0 && hasPhone(r[iPhone]);
      if (ph) phoneAll++;
      if (subscribed) { subscribers++; if (ph) phone++; }
    }
    if (total === 0) return Response.json({ error: 'Geçerli müşteri satırı bulunamadı' }, { status: 400 });

    const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
    const tenant = t?.id;
    const now = new Date().toISOString();
    const rowsUp = [
      { tenant_id: tenant, key: 'newsletter_exact_subscribers', value: String(subscribers) },
      { tenant_id: tenant, key: 'newsletter_phone_subscribers', value: String(phone) },
      { tenant_id: tenant, key: 'newsletter_total_customers', value: String(total) },
      { tenant_id: tenant, key: 'newsletter_csv_at', value: now },
    ];
    const { error } = await supabase.from('app_meta').upsert(rowsUp, { onConflict: 'tenant_id,key' });
    if (error) return Response.json({ error: error.message }, { status: 500 });

    return Response.json({ ok: true, subscribers, phone, phoneAll, total, hasConsentCol: iEmailSub >= 0 });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
