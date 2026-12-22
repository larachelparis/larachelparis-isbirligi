// Video Değerlendirme Standardı v3.0 — arayüz yardımcıları
// Standart: 04-Projects/youtube-tr/strategy/VIDEO-DEGERLENDIRME-STANDARDI.md

// Skor yorumlama tablosu: 85+ güçlü · 70-84 iyi · 55-69 zayıf · <55 kritik
export const skorRenk = (pct) => {
  if (pct == null) return ['#a8a29e', '#f5f5f4'];
  if (pct >= 85) return ['#16a34a', '#f0fdf4'];
  if (pct >= 70) return ['#65a30d', '#f7fee7'];
  if (pct >= 55) return ['#d97706', '#fffbeb'];
  return ['#dc2626', '#fef2f2'];
};

export const BLOK_AD = {
  B1: 'B1 · Performans sinyalleri',
  B2: 'B2 · Başlık + thumbnail paketi',
  B3: 'B3 · Açıklama + yapı',
  B4: 'B4 · Oturum katkısı + etkileşim',
  B5: 'B5 · Hijyen + dağıtım',
  C1: 'C1 · Transkript ve altyazı',
  C2: 'C2 · Yapı ve parçalanabilirlik',
  C3: 'C3 · Site tarafı',
  C4: 'C4 · Otorite (E-E-A-T)',
};

export const VERDICT = {
  gecti: ['Geçti', '#16a34a', '#f0fdf4'],
  kismi: ['Kısmi', '#d97706', '#fffbeb'],
  kaldi: ['Kaldı', '#dc2626', '#fef2f2'],
  olculemedi: ['Ölçülemedi', '#a8a29e', '#f5f5f4'],
  uygulanmaz: ['Uygulanmaz', '#a8a29e', '#fafaf9'],
};
