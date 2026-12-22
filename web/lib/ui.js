export const ACT = {
  var: ['Başlıkta var', '#f5f5f4', '#78716c'],
  basliga: ['Başlığa ekle', '#eff6ff', '#2563eb'],
  aciklama: ['Açıklamaya', '#f5f5f4', '#57534e'],
  duzelt: ['Düzelt', '#fef2f2', '#dc2626'],
  dil: ['Türkçe ekle', '#fffbeb', '#d97706'],
  reject: ['Alaka yok', '#f5f5f4', '#a8a29e'],
  rakip: ['Rakip markası', '#fff7ed', '#f97316'],
  icerik: ['İçerik fırsatı', '#f0fdf4', '#16a34a'],
};

export const tl = (n) => (n == null ? '—' : Number(n).toLocaleString('tr-TR') + '₺');
export const num = (n) => (n == null ? '—' : Number(n).toLocaleString('tr-TR'));
