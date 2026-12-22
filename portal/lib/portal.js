import { redirect } from 'next/navigation';
import { createClient } from './supabase/server';

// Her korumalı sayfanın girişi: oturum + influencer kaydı eşleşmesi.
// portal_claim ilk girişte hesabı mevcut kayda bağlar; sonraki çağrılarda yalnız durumu döner.
export async function requireMember({ allowPending = false } = {}) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/giris');

  const { data: claim, error } = await supabase.rpc('portal_claim');
  if (error) throw new Error(error.message);
  const status = claim?.status || 'unregistered';

  if (status === 'unregistered') redirect('/kayit');
  if (status === 'blocked') redirect('/beklemede');
  if (status === 'pending' && !allowPending) redirect('/beklemede');

  const { data: me } = await supabase.rpc('portal_me');
  return { supabase, user, me, status };
}

export const COLLAB_LABEL = { barter: 'Ürün karşılığı', paid: 'Ücretli' };

export { PAID_NOTICE } from './notices';

export const PLATFORM_LABEL = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube' };

export const STATUS_LABEL = {
  offered: 'Sana teklif var',
  applied: 'Başvuruldu',
  approved: 'Onaylandı',
  waitlist: 'Yedek listede',
  rejected: 'Bu sefer olmadı',
  shipped: 'Ürün yola çıktı',
  delivered: 'Ürün teslim edildi',
  content_submitted: 'İçerik gönderildi',
  revision: 'Revizyon istendi',
  content_approved: 'İçerik onaylandı',
  published: 'Yayınlandı',
  completed: 'Tamamlandı',
  cancelled: 'Geri çekildi',
};

export const PAYMENT_LABEL = { pending: 'Ödeme bekliyor', paid: 'Ödendi' };

// Bir iş birliğinin geçtiği adımlar (ana sayfadaki iş akışı ve Başvurularım filtreleri).
export const STAGES = [
  { key: 'basvuru', label: 'Başvuru', hint: 'Değerlendiriliyor', icon: 'hourglass', statuses: ['offered', 'applied', 'waitlist'] },
  { key: 'onay', label: 'Onay', hint: 'Ürün hazırlanıyor', icon: 'checkCircle', statuses: ['approved'] },
  { key: 'kargo', label: 'Kargo', hint: 'Ürün yolda', icon: 'truck', statuses: ['shipped'] },
  { key: 'cekim', label: 'Çekim', hint: 'İçeriği hazırla', icon: 'camera', statuses: ['delivered'] },
  { key: 'inceleme', label: 'İnceleme', hint: 'Ekip kontrol ediyor', icon: 'eye', statuses: ['content_submitted', 'revision'] },
  { key: 'yayin', label: 'Yayın', hint: 'Paylaşım zamanı', icon: 'megaphone', statuses: ['content_approved', 'published'] },
  { key: 'tamam', label: 'Tamamlandı', hint: 'İş birliği bitti', icon: 'check', statuses: ['completed'] },
];

export function stageOf(status) {
  return STAGES.find((s) => s.statuses.includes(status))?.key || null;
}

// Durum rozetinin tonu: sende iş var (warn) / olumlu (ok) / kapandı (off) / bekliyor (info).
export function statusTone(status) {
  if (['offered', 'delivered', 'revision', 'content_approved'].includes(status)) return 'warn';
  if (['approved', 'shipped', 'published', 'completed'].includes(status)) return 'ok';
  if (['rejected', 'cancelled'].includes(status)) return 'off';
  return 'info';
}

// Profil tamamlama listesi: her madde eksikse ana sayfada bir adım kartı olur.
export function profileChecklist(me = {}) {
  const has = (v) => (Array.isArray(v) ? v.length > 0 : v != null && String(v).trim() !== '');
  return [
    { key: 'hesap', label: 'Sosyal medya hesabını ekle', hint: 'Instagram, TikTok ya da YouTube kullanıcı adın.', icon: 'at', done: has(me.ig_handle) || has(me.tt_handle) || has(me.yt_handle) },
    { key: 'takipci', label: 'Takipçi sayını yaz', hint: 'Projelerin takipçi şartını buna göre eşleştiriyoruz.', icon: 'heart', done: has(me.ig_followers) || has(me.tt_followers) || has(me.yt_followers) },
    { key: 'adres', label: 'Teslimat adresini ekle', hint: 'Onaylanınca ürün bu adrese gönderilir.', icon: 'pin', done: (me.address || '').trim().length >= 10 },
    { key: 'cilt', label: 'Cilt ve saç tipini seç', hint: 'Sana uygun ürünlerle eşleşmeni kolaylaştırır.', icon: 'user', done: has(me.skin_types) && has(me.hair_types) },
    { key: 'icerik', label: 'Ürettiğin içerik türlerini seç', hint: 'Reels, video, fotoğraf, yorum…', icon: 'camera', done: has(me.content_types) },
    { key: 'izin', label: 'Kullanım izinlerini belirt', hint: 'İçeriğin sitede ve reklamda kullanımı.', icon: 'file', done: has(me.usage_permission) && has(me.ads_permission) },
  ];
}

// İstanbul saatine göre selam (ana sayfa üst etiketi).
export function greeting(now = new Date()) {
  const h = Number(new Intl.DateTimeFormat('tr-TR', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Istanbul' }).format(now));
  if (h < 5) return 'İyi geceler';
  if (h < 12) return 'Günaydın';
  if (h < 18) return 'İyi günler';
  return 'İyi akşamlar';
}

// Son başvuru tarihi geçmemiş mi? (Tarih yoksa açık sayılır.)
export function isOpen(c, now = new Date()) {
  if (!c.apply_deadline) return true;
  const end = new Date(c.apply_deadline);
  end.setHours(23, 59, 59, 999);
  return end >= now;
}

export function tl(n) {
  if (n == null) return '';
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(n);
}

export function tarih(d) {
  if (!d) return '';
  return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' }).format(new Date(d));
}

// İçerik teslim süresi: ürün ulaştıktan sonra projenin teslim günü (panel ile aynı kural).
const DAY = 86400000;
export function contentDue(a, now = Date.now()) {
  if (a?.status !== 'delivered' || !a.delivered_at) return null;
  const days = Number(a.delivery_days) || 7;
  const due = new Date(a.delivered_at).getTime() + days * DAY;
  const left = Math.ceil((due - now) / DAY);
  return { due: new Date(due), left, overdue: left < 0, days };
}
export function dueText(d) {
  if (!d) return null;
  if (d.overdue) return `İçerik teslimi ${-d.left} gün gecikti`;
  if (d.left === 0) return 'İçerik tesliminde son gün bugün';
  return `İçerik teslimine ${d.left} gün kaldı`;
}

// Bildirim zili metinleri.
export const NOTIFY_TEXT = {
  offer: 'Sana doğrudan iş birliği teklifi geldi',
  message: 'Ekipten yeni mesaj',
  approved: 'Başvurun onaylandı',
  waitlist: 'Başvurun yedek listeye alındı',
  rejected: 'Başvurun bu sefer olmadı',
  shipped: 'Ürünün yola çıktı',
  delivered: 'Ürünün teslim edildi, içerik süresi başladı',
  revision: 'İçeriğin için revizyon istendi',
  content_approved: 'İçeriğin onaylandı, paylaşabilirsin',
  published: 'Paylaşımın kaydedildi',
  completed: 'İş birliği tamamlandı',
};
