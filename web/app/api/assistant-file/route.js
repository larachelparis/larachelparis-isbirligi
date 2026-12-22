import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';
import * as XLSX from 'xlsx';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const MAX_CHARS = 24000; // modele gidecek metin ust siniri (asiri buyuk tablolari kirp)

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });

    const form = await req.formData();
    const file = form.get('file');
    if (!file || typeof file === 'string') return Response.json({ error: 'Dosya yok' }, { status: 400 });
    const name = file.name || 'dosya';
    const ext = (name.split('.').pop() || '').toLowerCase();
    const buf = new Uint8Array(await file.arrayBuffer());
    if (buf.length > 8 * 1024 * 1024) return Response.json({ error: 'Dosya çok büyük (maks 8MB).' }, { status: 400 });

    let text = '', rowInfo = '';
    if (['xlsx', 'xls', 'xlsm', 'csv', 'tsv'].includes(ext)) {
      const wb = XLSX.read(buf, { type: 'array' });
      const parts = [];
      let totalRows = 0;
      for (const sn of wb.SheetNames) {
        const ws = wb.Sheets[sn];
        const json = XLSX.utils.sheet_to_json(ws, { defval: '' });
        if (!json.length) continue;
        totalRows += json.length;
        // Sutun basliklari + satirlar; CSV benzeri kompakt metin
        const csv = XLSX.utils.sheet_to_csv(ws, { blankrows: false });
        parts.push(`# Sayfa: ${sn} (${json.length} satır)\n${csv}`);
      }
      text = parts.join('\n\n') || '(boş tablo)';
      rowInfo = `${totalRows} satır`;
    } else if (['txt', 'md', 'json', 'log'].includes(ext)) {
      text = new TextDecoder('utf-8').decode(buf);
      rowInfo = `${text.split(/\r?\n/).length} satır`;
    } else {
      return Response.json({ error: `Desteklenmeyen tür (.${ext}). Excel (.xlsx/.csv) veya metin (.txt/.json) yükle.` }, { status: 400 });
    }

    let truncated = false;
    if (text.length > MAX_CHARS) { text = text.slice(0, MAX_CHARS); truncated = true; }
    return Response.json({ name, rowInfo, truncated, text });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
