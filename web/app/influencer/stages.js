// İş birliği aşamaları (panel tarafı): Kolaj marka panelindeki iş akışının karşılığı.
// Bölüm menüsü, ana panel ve Başvurular sayfasındaki ?asama= filtresi bunu kullanır.
export const STAGES = [
  { key: 'basvuru', label: 'Başvuru', hint: 'Üretici seç', icon: 'inbox', statuses: ['applied', 'waitlist'] },
  { key: 'kargo', label: 'Kargo', hint: 'Ürünü gönder', icon: 'truck', statuses: ['approved'] },
  { key: 'cekim', label: 'Çekim', hint: 'Üretici çekiyor', icon: 'camera', statuses: ['shipped', 'delivered', 'revision'] },
  { key: 'inceleme', label: 'İnceleme', hint: 'İçeriği onayla', icon: 'eye', statuses: ['content_submitted'] },
  { key: 'yayin', label: 'Yayın', hint: 'Paylaşım bekleniyor', icon: 'megaphone', statuses: ['content_approved'] },
  { key: 'tamam', label: 'Tamamlandı', hint: 'İçerik yayında', icon: 'check', statuses: ['published', 'completed'] },
];

// Menüdeki birleşik aşama: çekimden yayına kadar her şey "Devam eden".
export const GROUPS = {
  devam: ['shipped', 'delivered', 'revision', 'content_submitted', 'content_approved'],
};

export function statusesFor(asama) {
  if (GROUPS[asama]) return GROUPS[asama];
  return STAGES.find((s) => s.key === asama)?.statuses || null;
}

export const ASAMA_LABEL = {
  basvuru: 'Seçim bekleyen', kargo: 'Kargolar', devam: 'Devam eden', tamam: 'Tamamlanan',
  cekim: 'Çekimde', inceleme: 'İncelemede', yayin: 'Yayın bekleyen',
};

export function greeting(now = new Date()) {
  const h = Number(new Intl.DateTimeFormat('tr-TR', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Istanbul' }).format(now));
  if (h < 5) return 'İyi geceler';
  if (h < 12) return 'Günaydın';
  if (h < 18) return 'İyi günler';
  return 'İyi akşamlar';
}
