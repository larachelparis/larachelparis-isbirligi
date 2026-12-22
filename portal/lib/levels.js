// Seviye ve skor kuralları — panelin web/app/influencer/scoring.js dosyasının portal kopyası.
// İki uygulama ayrı derlendiği için kod paylaşılamıyor; kural değişirse İKİ dosya da güncellenmeli.

const DONE = ['published', 'completed'];
const DAY = 86400000;

export const LEVELS = [
  { key: 'kesifci', n: 1, label: '1. Seviye', color: '#57534e', bg: '#f5f5f4',
    need: 'Portala katıl', desc: 'Portala katıldın; ilk iş birliğin seni bekliyor.' },
  { key: 'yildiz', n: 2, label: '2. Seviye', color: '#b45309', bg: '#fef3c7',
    need: '1 iş birliğini tamamla', desc: 'En az bir iş birliğini paylaşımla tamamladın.' },
  { key: 'usta', n: 3, label: '3. Seviye', color: '#1d4ed8', bg: '#dbeafe',
    need: '3 iş birliği ve skor 60+', desc: 'Düzenli ve güvenilir çalışıyorsun.' },
  { key: 'efsane', n: 4, label: '4. Seviye', color: '#7c3aed', bg: '#f3e8ff',
    need: '6 iş birliği ve skor 75+', desc: 'En deneyimli içerik üreticilerimizdensin.' },
];
export const LEVEL = Object.fromEntries(LEVELS.map((l) => [l.key, l]));
export const ELITE = { label: 'Elit performans', need: 'En az 2 iş birliği ve skor 85+', desc: 'Seviyeden bağımsız ek rozet: işini hem zamanında hem revizyonsuz teslim edenlere verilir.' };
export const SCORE_PARTS = [
  { key: 'completion', label: 'Tamamlama', weight: 40, tip: 'Ürününü aldığın işi sonuna kadar götür. Ürün ulaştıktan sonra yarım kalan iş skoru düşürür.' },
  { key: 'speed', label: 'Hız', weight: 35, tip: 'İçeriği projenin teslim süresi içinde gönder. Süreyi aşan her gün skordan düşer.' },
  { key: 'clean', label: 'Revizyonsuz teslim', weight: 25, tip: 'Brief\'i dikkatle oku. Revizyon istenmeden onaylanan içerik skoru yükseltir.' },
];
// Bir üst seviyenin eşiği (iş sayısı, en düşük skor)
const NEXT = { kesifci: { jobs: 1, score: null }, yildiz: { jobs: 3, score: 60 }, usta: { jobs: 6, score: 75 }, efsane: null };

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

// input: portal_my_level_inputs() → { worked, apps:[{id,status,shipped_at,delivered_at,delivery_days}], dels:[...] }
export function myLevel(input) {
  const list = input?.apps || [];
  const dels = input?.dels || [];
  const byApp = new Map();
  for (const d of dels) {
    if (!byApp.has(d.application_id)) byApp.set(d.application_id, []);
    byApp.get(d.application_id).push(d);
  }
  const done = list.filter((a) => DONE.includes(a.status)).length;
  const cancelled = list.filter((a) => a.status === 'cancelled' && a.shipped_at).length;
  const speeds = [];
  let withContent = 0;
  let revised = 0;
  for (const a of list) {
    const ds = (byApp.get(a.id) || []).slice().sort((x, y) => String(x.created_at).localeCompare(String(y.created_at)));
    if (!ds.length) continue;
    withContent += 1;
    if (ds.some((d) => d.feedback || d.status === 'revision') || a.status === 'revision') revised += 1;
    const first = ds.find((d) => d.url || d.status !== 'revision');
    if (a.delivered_at && first?.created_at) {
      const took = (new Date(first.created_at) - new Date(a.delivered_at)) / DAY;
      if (took >= 0) speeds.push(clamp(100 - Math.max(0, took - (a.delivery_days || 7)) * 12));
    }
  }
  let score = null;
  let parts = null;
  if (done + cancelled + withContent > 0) {
    const completion = done + cancelled ? done / (done + cancelled) : 1;
    const speed = speeds.length ? speeds.reduce((s, v) => s + v, 0) / speeds.length : 80;
    const clean = withContent ? 1 - revised / withContent : 1;
    score = Math.round(0.4 * completion * 100 + 0.35 * speed + 0.25 * clean * 100);
    parts = { completion: Math.round(completion * 100), speed: Math.round(speed), clean: Math.round(clean * 100) };
  }
  const jobs = done + (input?.worked && !done ? 1 : 0);
  let level = 'kesifci';
  if (jobs >= 6 && (score ?? 0) >= 75) level = 'efsane';
  else if (jobs >= 3 && (score ?? 0) >= 60) level = 'usta';
  else if (jobs >= 1) level = 'yildiz';

  const next = NEXT[level];
  const toGo = next ? {
    level: LEVELS[LEVEL[level].n],
    jobs: Math.max(0, next.jobs - jobs),
    score: next.score != null && (score ?? 0) < next.score ? next.score : null,
  } : null;
  return { level, score, parts, jobs, done, elite: done >= 2 && (score ?? 0) >= 85, toGo };
}
