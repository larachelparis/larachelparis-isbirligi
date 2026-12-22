// Influencer portalı — panel tarafı etiketleri ve seçenekleri.

export const CAMPAIGN_STATUS = { draft: 'Taslak', open: 'Yayında', closed: 'Kapandı' };
export const COLLAB = { barter: 'Ürün karşılığı', paid: 'Ücretli' };

export const PLATFORMS = [['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['youtube', 'YouTube']];
export const CONTENT_TYPES = ['Reels', 'TikTok videosu', 'Story', 'Ham UGC video', 'Fotoğraf', 'YouTube Shorts'];

export const APP_STATUS = {
  offered: 'Teklif gönderildi',
  applied: 'Başvurdu',
  approved: 'Onaylandı',
  waitlist: 'Yedek',
  rejected: 'Reddedildi',
  shipped: 'Ürün gönderildi',
  delivered: 'Teslim edildi',
  content_submitted: 'İçerik yüklendi',
  revision: 'Revizyon istendi',
  content_approved: 'İçerik onaylandı',
  published: 'Yayınlandı',
  completed: 'Tamamlandı',
  cancelled: 'İptal',
};
export const APP_STATUSES = Object.keys(APP_STATUS);

export const PAYMENT = { none: 'Ödeme yok', pending: 'Ödeme bekliyor', paid: 'Ödendi' };
export const PAYMENT_STATUSES = Object.keys(PAYMENT);

export const STATUS_COLOR = {
  offered: '#7c3aed', applied: '#2563eb', approved: '#16a34a', waitlist: '#b45309', rejected: '#b91c1c',
  shipped: '#0e7490', delivered: '#0e7490', content_submitted: '#7c3aed', revision: '#b45309',
  content_approved: '#16a34a', published: '#16a34a', completed: '#57534e', cancelled: '#a8a29e',
  draft: '#78716c', open: '#16a34a', closed: '#a8a29e',
};

export const tl = (n) => (n == null ? '' : new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(n));
export const tarih = (d) => (d ? new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Istanbul' }).format(new Date(d)) : '');
