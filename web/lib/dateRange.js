// Tarih aralığı preset mantığı — hem DateRangePicker (client) hem sunucu sayfaları kullanır.
const addM = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, d.getDate());
const monday = (d) => { const x = new Date(d); const w = (x.getDay() + 6) % 7; x.setDate(x.getDate() - w); return x; };

export const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseDate = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };

export function presetRange(key, today = new Date()) {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const q = Math.floor(t.getMonth() / 3);
  switch (key) {
    case 'bugun': return [t, t];
    case 'dun': { const y = new Date(t); y.setDate(t.getDate() - 1); return [y, y]; }
    case 'buhafta': return [monday(t), t];
    case 'gecenhafta': { const m = monday(t); const s = new Date(m); s.setDate(m.getDate() - 7); const e = new Date(m); e.setDate(m.getDate() - 1); return [s, e]; }
    case 'son7': { const s = new Date(t); s.setDate(t.getDate() - 6); return [s, t]; }
    case 'son30': { const s = new Date(t); s.setDate(t.getDate() - 29); return [s, t]; }
    case 'buay': return [new Date(t.getFullYear(), t.getMonth(), 1), t];
    case 'gecenay': return [new Date(t.getFullYear(), t.getMonth() - 1, 1), new Date(t.getFullYear(), t.getMonth(), 0)];
    case 'son3': return [addM(t, -3), t];
    case 'son6': return [addM(t, -6), t];
    case 'son12': return [addM(t, -12), t];
    case 'son16': return [addM(t, -16), t];
    case 'buceyrek': return [new Date(t.getFullYear(), q * 3, 1), t];
    case 'gecenceyrek': return [new Date(t.getFullYear(), (q - 1) * 3, 1), new Date(t.getFullYear(), q * 3, 0)];
    case 'buyil': return [new Date(t.getFullYear(), 0, 1), t];
    case 'gecenyil': return [new Date(t.getFullYear() - 1, 0, 1), new Date(t.getFullYear() - 1, 11, 31)];
    default: return null;
  }
}

export const PRESETS_HIZLI = [['bugun', 'Bugün'], ['dun', 'Dün'], ['buhafta', 'Bu Hafta'], ['gecenhafta', 'Geçen Hafta'], ['son7', 'Son 7 Gün'], ['son30', 'Son 30 Gün']];
export const PRESETS_UZUN = [['buay', 'Bu Ay'], ['gecenay', 'Geçen Ay'], ['son3', 'Son 3 Ay'], ['son6', 'Son 6 Ay'], ['son12', 'Son 12 Ay'], ['son16', 'Son 16 Ay'], ['buceyrek', 'Bu Çeyrek'], ['gecenceyrek', 'Geçen Çeyrek'], ['buyil', 'Bu Yıl'], ['gecenyil', 'Geçen Yıl']];
export const ALL_PRESETS = [...PRESETS_HIZLI, ...PRESETS_UZUN];

// Sunucu sayfası: searchParams'tan {fromISO, toISO} çözer. from/to yoksa defaultPreset uygulanır.
export function resolveRange(searchParams, defaultPreset = 'son30') {
  const f = parseDate(searchParams?.from);
  const t = parseDate(searchParams?.to);
  if (f && t) return { fromISO: isoDate(f), toISO: isoDate(t), preset: searchParams?.preset || null };
  const [s, e] = presetRange(defaultPreset) || presetRange('son30');
  return { fromISO: isoDate(s), toISO: isoDate(e), preset: defaultPreset };
}
