// Başvuru filtreleri (Kolaj'daki filtre panelinin karşılığı). Sayfa ve Excel dışa aktarımı
// aynı fonksiyonları kullanır; böylece Excel ekranda görülen listeyle birebir aynı olur.
import { statusesFor } from '../stages';
import { EMPTY_SCORE } from '../scoring';
import { contentDue } from '../deadline';

export const AGE_BUCKETS = [
  ['18-24', 'Yaş 18–24', 18, 24],
  ['25-34', 'Yaş 25–34', 25, 34],
  ['35-44', 'Yaş 35–44', 35, 44],
  ['45+', 'Yaş 45+', 45, 200],
  ['yok', 'Yaşı bilinmiyor', null, null],
];
export const FOLLOWER_BUCKETS = [
  ['0-10', '10 bine kadar', 0, 9999],
  ['10-50', '10–50 bin', 10000, 49999],
  ['50-100', '50–100 bin', 50000, 99999],
  ['100+', '100 bin+', 100000, Infinity],
];
export const MARKS = [
  ['favori', 'Favoriler'],
  ['incelenmedi', 'İncelenmemiş'],
  ['incelendi', 'İncelenen'],
];
export const SORTS = [
  ['', 'En yeni başvuru'],
  ['puan', 'Puana göre'],
  ['takipci', 'Takipçiye göre'],
  ['etkilesim', 'Etkileşime göre'],
];

export const FILTER_KEYS = ['sehir', 'yas', 'cilt', 'takipci', 'seviye', 'isaret', 'sirala', 'ara'];

export function parseFilters(sp = {}) {
  const get = (k) => (typeof sp[k] === 'string' && sp[k].trim() ? sp[k].trim().slice(0, 80) : null);
  return {
    proje: Number(sp.proje) || null,
    durum: get('durum'),
    asama: statusesFor(sp.asama) ? sp.asama : null,
    mesaj: sp.mesaj === '1',
    gecikme: sp.gecikme === '1',
    sehir: get('sehir'),
    yas: get('yas'),
    cilt: get('cilt'),
    takipci: get('takipci'),
    seviye: get('seviye'),
    isaret: get('isaret'),
    sirala: get('sirala') || '',
    ara: get('ara'),
  };
}

const trLower = (s) => String(s || '').toLocaleLowerCase('tr-TR').trim();
export const cityOf = (i) => {
  const c = String(i?.city || '').trim();
  return c ? c.toLocaleLowerCase('tr-TR').replace(/^./, (x) => x.toLocaleUpperCase('tr-TR')) : null;
};
export const skinsOf = (i) => String(i?.skin_types || '').split(/[,;/]/).map((s) => s.trim()).filter(Boolean);
export const followersOf = (i) => Math.max(i?.ig_followers || 0, i?.tt_followers || 0, i?.yt_followers || 0);

export function ageOf(birthday, now = new Date()) {
  if (!birthday) return null;
  const b = new Date(birthday);
  if (Number.isNaN(b.getTime())) return null;
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age -= 1;
  return age > 0 && age < 120 ? age : null;
}
export function ageBucket(birthday) {
  const age = ageOf(birthday);
  if (age == null) return 'yok';
  return AGE_BUCKETS.find(([, , lo, hi]) => lo != null && age >= lo && age <= hi)?.[0] || 'yok';
}
export function followerBucket(i) {
  const f = followersOf(i);
  return FOLLOWER_BUCKETS.find(([, , lo, hi]) => f >= lo && f <= hi)?.[0] || '0-10';
}

// Kişi özellikleri filtresi: her boyut kendi dışındaki filtrelerle sayılır (yüzlü sayaç).
function matchPerson(a, f, scores, skip) {
  const i = a.influencers || {};
  const sc = scores.get(a.influencer_id) || EMPTY_SCORE;
  if (skip !== 'sehir' && f.sehir && cityOf(i) !== f.sehir) return false;
  if (skip !== 'yas' && f.yas && ageBucket(i.birthday) !== f.yas) return false;
  if (skip !== 'cilt' && f.cilt && !skinsOf(i).some((s) => trLower(s) === trLower(f.cilt))) return false;
  if (skip !== 'takipci' && f.takipci && followerBucket(i) !== f.takipci) return false;
  if (skip !== 'seviye' && f.seviye) {
    if (f.seviye === 'elit' ? !sc.elite : sc.level !== f.seviye) return false;
  }
  if (skip !== 'isaret' && f.isaret) {
    if (f.isaret === 'favori' && !i.favorite) return false;
    if (f.isaret === 'incelendi' && !a.reviewed_at) return false;
    if (f.isaret === 'incelenmedi' && a.reviewed_at) return false;
  }
  if (skip !== 'ara' && f.ara) {
    const hay = trLower([i.full_name, i.email, i.ig_handle, i.tt_handle, i.phone].filter(Boolean).join(' '));
    if (!hay.includes(trLower(f.ara).replace(/^@/, ''))) return false;
  }
  return true;
}

// Aşama/durum/mesaj filtresi (mevcut çipler)
function matchStage(a, f, unreadApps) {
  const asamaSt = f.asama ? statusesFor(f.asama) : null;
  return (!f.durum || a.status === f.durum) && (!asamaSt || asamaSt.includes(a.status)) && (!f.mesaj || unreadApps.has(a.id)) && (!f.gecikme || Boolean(contentDue(a)?.overdue));
}

export function applyFilters(apps, f, { scores, unreadApps = new Set() }) {
  const out = apps.filter((a) => (!f.proje || a.campaign_id === f.proje) && matchStage(a, f, unreadApps) && matchPerson(a, f, scores));
  const sc = (a) => scores.get(a.influencer_id) || EMPTY_SCORE;
  if (f.sirala === 'puan') out.sort((x, y) => (sc(y).score ?? -1) - (sc(x).score ?? -1) || sc(y).done - sc(x).done);
  else if (f.sirala === 'takipci') out.sort((x, y) => followersOf(y.influencers) - followersOf(x.influencers));
  else if (f.sirala === 'etkilesim') out.sort((x, y) => (Number(y.influencers?.engagement_rate) || 0) - (Number(x.influencers?.engagement_rate) || 0));
  return out;
}

// Panel seçenekleri ve sayaçlar: her boyut, diğer filtreler uygulanmış listeden sayılır.
export function facets(apps, f, { scores, unreadApps = new Set() }) {
  const base = apps.filter((a) => (!f.proje || a.campaign_id === f.proje) && matchStage(a, f, unreadApps));
  const count = (dim, keyFn) => {
    const m = new Map();
    for (const a of base) {
      if (!matchPerson(a, f, scores, dim)) continue;
      for (const k of [].concat(keyFn(a))) if (k) m.set(k, (m.get(k) || 0) + 1);
    }
    return m;
  };
  const sc = (a) => scores.get(a.influencer_id) || EMPTY_SCORE;
  return {
    sehir: [...count('sehir', (a) => cityOf(a.influencers)).entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], 'tr')),
    yas: count('yas', (a) => ageBucket(a.influencers?.birthday)),
    cilt: [...count('cilt', (a) => skinsOf(a.influencers)).entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], 'tr')),
    takipci: count('takipci', (a) => followerBucket(a.influencers)),
    seviye: count('seviye', (a) => [sc(a).level, sc(a).elite ? 'elit' : null]),
    isaret: count('isaret', (a) => [a.influencers?.favorite ? 'favori' : null, a.reviewed_at ? 'incelendi' : 'incelenmedi']),
  };
}
