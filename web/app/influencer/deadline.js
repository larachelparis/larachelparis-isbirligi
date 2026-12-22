// İçerik teslim süresi (SLA): ürün ulaştıktan sonra projenin teslim günü kadar süre.
// Yalnız "teslim edildi" (içerik bekleniyor) aşamasında sayılır; portal aynı kuralı kullanır.
const DAY = 86400000;
export const DEFAULT_DELIVERY_DAYS = 7;

export function contentDue(a, now = Date.now()) {
  if (a?.status !== 'delivered' || !a.delivered_at) return null;
  const days = Number(a.campaigns?.delivery_days ?? a.delivery_days) || DEFAULT_DELIVERY_DAYS;
  const due = new Date(a.delivered_at).getTime() + days * DAY;
  const left = Math.ceil((due - now) / DAY);
  return { due: new Date(due), left, overdue: left < 0, days };
}

export function dueLabel(d) {
  if (!d) return null;
  if (d.overdue) return `${-d.left} gün gecikti`;
  if (d.left === 0) return 'Son gün bugün';
  return `${d.left} gün kaldı`;
}

export const dueTone = (d) => (!d ? null : d.overdue ? 'late' : d.left <= 2 ? 'soon' : 'ok');
