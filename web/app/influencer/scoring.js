// Üretici skoru ve seviyesi (1. Seviye › 2. › 3. › 4. Seviye). Anahtarlar eski adlarla kalır (kesifci…efsane).
// Portal aynı kuralları portal/lib/levels.js'te kullanır; değişiklik iki yerde de yapılmalı.
// Tamamen kendi geçmiş verimizden hesaplanır; ayrı tablo yok, her sayfa açılışında yeniden çıkar.
//
// Bileşenler (yalnız geçmişi olan kişide):
//  - Tamamlama  (%40): bitirdiği iş / (bitirdiği + iptal olan) — ürün aldıktan sonra yarım bırakma cezası
//  - Hız        (%35): ürün ulaştıktan sonra ilk içeriğin gelme süresi, projenin teslim süresine göre
//  - Revizyonsuzluk (%25): içerik gönderdiği işlerde revizyon istenmeyen oranı
// Seviye: bitirilen iş sayısı + skor. "Elit performans": en az 2 iş ve skor ≥ 85.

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
export const ELITE = { label: 'Elit performans', need: 'En az 2 iş birliği ve skor 85+', desc: 'Seviyeden bağımsız ek rozet: işini hem zamanında hem revizyonsuz teslim edenlere verilir.' };
export const SCORE_PARTS = [
  { key: 'completion', label: 'Tamamlama', weight: 40, tip: 'Ürününü aldığın işi sonuna kadar götür. Ürün ulaştıktan sonra yarım kalan iş skoru düşürür.' },
  { key: 'speed', label: 'Hız', weight: 35, tip: 'İçeriği projenin teslim süresi içinde gönder. Süreyi aşan her gün skordan düşer.' },
  { key: 'clean', label: 'Revizyonsuz teslim', weight: 25, tip: 'Brief\'i dikkatle oku. Revizyon istenmeden onaylanan içerik skoru yükseltir.' },
];
export const LEVEL = Object.fromEntries(LEVELS.map((l) => [l.key, l]));

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

// apps: tüm başvurular (campaigns(delivery_days) ile); dels: application_deliverables (created_at, status, feedback)
export function computeScores(apps = [], dels = [], influencers = []) {
  const delsByApp = new Map();
  for (const d of dels) {
    if (!delsByApp.has(d.application_id)) delsByApp.set(d.application_id, []);
    delsByApp.get(d.application_id).push(d);
  }
  const byInf = new Map();
  for (const a of apps) {
    if (!a.influencer_id) continue;
    if (!byInf.has(a.influencer_id)) byInf.set(a.influencer_id, []);
    byInf.get(a.influencer_id).push(a);
  }
  const worked = new Map(influencers.map((i) => [i.id, Boolean(i.worked)]));
  for (const a of apps) if (a.influencers && a.influencer_id) worked.set(a.influencer_id, worked.get(a.influencer_id) || Boolean(a.influencers.worked));

  const out = new Map();
  const ids = new Set([...byInf.keys(), ...worked.keys()]);
  for (const id of ids) {
    const list = byInf.get(id) || [];
    const done = list.filter((a) => DONE.includes(a.status)).length;
    const cancelled = list.filter((a) => a.status === 'cancelled' && a.shipped_at).length;
    const active = list.filter((a) => !['applied', 'waitlist', 'rejected', 'cancelled', ...DONE].includes(a.status)).length;

    // Hız: teslimden ilk içeriğe kaç gün (proje hedefine göre)
    const speeds = [];
    const days = [];
    let withContent = 0;
    let revised = 0;
    for (const a of list) {
      const ds = (delsByApp.get(a.id) || []).slice().sort((x, y) => String(x.created_at).localeCompare(String(y.created_at)));
      if (!ds.length) continue;
      withContent += 1;
      if (ds.some((d) => d.feedback || d.status === 'revision') || a.status === 'revision') revised += 1;
      const first = ds.find((d) => d.url || d.status !== 'revision');
      if (a.delivered_at && first?.created_at) {
        const took = (new Date(first.created_at) - new Date(a.delivered_at)) / DAY;
        if (took >= 0) {
          const target = a.campaigns?.delivery_days || 7;
          days.push(took);
          speeds.push(clamp(100 - Math.max(0, took - target) * 12));
        }
      }
    }

    const hasHistory = done + cancelled + withContent > 0;
    let score = null;
    let parts = null;
    if (hasHistory) {
      const completion = done + cancelled ? done / (done + cancelled) : 1;
      const speed = speeds.length ? speeds.reduce((s, v) => s + v, 0) / speeds.length : 80;
      const clean = withContent ? 1 - revised / withContent : 1;
      score = Math.round(0.4 * completion * 100 + 0.35 * speed + 0.25 * clean * 100);
      parts = { completion: Math.round(completion * 100), speed: Math.round(speed), clean: Math.round(clean * 100) };
    }

    const jobs = done + (worked.get(id) && !done ? 1 : 0); // portaldan önceki iş birliği bir iş sayılır
    let level = 'kesifci';
    if (jobs >= 6 && (score ?? 0) >= 75) level = 'efsane';
    else if (jobs >= 3 && (score ?? 0) >= 60) level = 'usta';
    else if (jobs >= 1) level = 'yildiz';

    out.set(id, {
      score,
      parts,
      jobs,
      level,
      elite: done >= 2 && (score ?? 0) >= 85,
      done,
      active,
      cancelled,
      revisionRate: withContent ? Math.round((revised / withContent) * 100) : null,
      avgDays: days.length ? Math.round((days.reduce((s, v) => s + v, 0) / days.length) * 10) / 10 : null,
    });
  }
  return out;
}

export const EMPTY_SCORE = { score: null, parts: null, jobs: 0, level: 'kesifci', elite: false, done: 0, active: 0, cancelled: 0, revisionRate: null, avgDays: null };
