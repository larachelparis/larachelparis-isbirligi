// Stratejik plan renkleri — kategori bazlı çubuk rengi + durum noktası. Hem server (page) hem client (Roadmap) kullanır.

// [arkaplan, yazı, kenar]
export const CAT_COLORS = {
  'Kampanya': ['#ffe4e6', '#be123c', '#fecdd3'],            // gül kurusu
  'Trendyol Kampanya': ['#ffedd5', '#c2410c', '#fed7aa'],   // Trendyol turuncu
  'SEO': ['#dbeafe', '#1d4ed8', '#bfdbfe'],                 // mavi
  'İçerik': ['#ccfbf1', '#0f766e', '#99f6e4'],              // teal
  'Medya': ['#ede9fe', '#6d28d9', '#ddd6fe'],               // mor
  'Trendyol': ['#fef3c7', '#92400e', '#fde68a'],            // sarımsı
  'Hepsiburada': ['#fae8ff', '#a21caf', '#f5d0fe'],         // fuşya
  'Sosyal': ['#fce7f3', '#be185d', '#fbcfe8'],              // pembe
  'E-posta': ['#e0f2fe', '#0369a1', '#bae6fd'],             // açık mavi
  'Operasyon': ['#e2e8f0', '#475569', '#cbd5e1'],           // arduvaz
  'Genel': ['#e2e8f0', '#475569', '#cbd5e1'],
};

const PALETTE = [
  ['#dcfce7', '#15803d', '#bbf7d0'],
  ['#fef9c3', '#a16207', '#fde68a'],
  ['#f3e8ff', '#7e22ce', '#e9d5ff'],
  ['#cffafe', '#0e7490', '#a5f3fc'],
  ['#ffe4e6', '#9f1239', '#fecdd3'],
  ['#e0e7ff', '#4338ca', '#c7d2fe'],
];

export function catColor(cat) {
  const c = (cat || 'Genel').trim();
  if (CAT_COLORS[c]) return CAT_COLORS[c];
  let h = 0; for (let i = 0; i < c.length; i++) h = (h * 31 + c.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

// Durum noktası rengi
export const STATUS_DOT = {
  planlandi: '#94a3b8',
  devam: '#2563eb',
  tamamlandi: '#16a34a',
  risk: '#dc2626',
};
export const STATUS_LABEL = {
  planlandi: 'Planlandı', devam: 'Devam ediyor', tamamlandi: 'Tamamlandı', risk: 'Riskli',
};
