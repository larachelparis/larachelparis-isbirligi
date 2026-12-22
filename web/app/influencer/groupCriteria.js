// Influencer grupları — kriter eşleştirme. Saf fonksiyonlar: hem tarayıcıda (canlı önizleme)
// hem sunucuda (kayıt / gönderim öncesi yeniden hesaplama) aynı kod çalışır.

export const INFLUENCER_COLS = 'id,full_name,email,ig_handle,ig_followers,tt_handle,tt_followers,yt_followers,engagement_rate,skin_types,hair_types,content_types,collab_model,city,worked,portal_status,has_affiliate';

export const PORTAL_STATUS = { none: 'Portala girmedi', pending: 'Onay bekliyor', active: 'Portal üyesi', blocked: 'Engelli' };

export const EMPTY_CRITERIA = {
  ig_min: null, ig_max: null, tt_min: null, tt_max: null, yt_min: null, er_min: null,
  skin: [], hair: [], content: [], collab: '', city: '', worked: '', affiliate: '', portal: [],
  has_email: true, manual_only: false,
};

const numOrNull = (v) => {
  if (v === '' || v == null) return null;
  const n = Number(String(v).replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const arr = (v) => (Array.isArray(v) ? v.map(String).filter(Boolean) : []);
const pick = (v, allowed) => (allowed.includes(v) ? v : '');

export function normalizeCriteria(raw) {
  const c = raw || {};
  return {
    ig_min: numOrNull(c.ig_min), ig_max: numOrNull(c.ig_max),
    tt_min: numOrNull(c.tt_min), tt_max: numOrNull(c.tt_max),
    yt_min: numOrNull(c.yt_min), er_min: numOrNull(c.er_min),
    skin: arr(c.skin), hair: arr(c.hair), content: arr(c.content),
    collab: pick(c.collab, ['barter', 'paid']),
    city: String(c.city || '').trim().slice(0, 60),
    worked: pick(c.worked, ['yes', 'no']),
    affiliate: pick(c.affiliate, ['yes', 'no']),
    portal: arr(c.portal).filter((p) => p in PORTAL_STATUS),
    has_email: c.has_email !== false,
    manual_only: c.manual_only === true,
  };
}

// "Karma Cilt, Kuru Cilt" gibi virgülle birleşik alanı parçalara ayırır.
export const splitMulti = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
const lower = (s) => String(s || '').toLocaleLowerCase('tr');
export const cleanEmail = (e) => String(e || '').trim().toLowerCase();
export const validEmail = (e) => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/.test(cleanEmail(e));

const inRange = (v, min, max) => {
  if (min == null && max == null) return true;
  if (v == null) return false;
  return (min == null || v >= min) && (max == null || v <= max);
};
const anyOf = (field, wanted) => {
  if (!wanted.length) return true;
  const have = splitMulti(field);
  return wanted.some((w) => have.includes(w));
};

export function matchInfluencer(i, c) {
  if (c.manual_only) return false;
  if (c.has_email && !validEmail(i.email)) return false;
  if (!inRange(i.ig_followers, c.ig_min, c.ig_max)) return false;
  if (!inRange(i.tt_followers, c.tt_min, c.tt_max)) return false;
  if (!inRange(i.yt_followers, c.yt_min, null)) return false;
  if (c.er_min != null && !(i.engagement_rate != null && Number(i.engagement_rate) >= c.er_min)) return false;
  if (!anyOf(i.skin_types, c.skin) || !anyOf(i.hair_types, c.hair) || !anyOf(i.content_types, c.content)) return false;
  if (c.collab === 'barter' && !/barter/i.test(i.collab_model || '')) return false;
  if (c.collab === 'paid' && !/ücretli/i.test(i.collab_model || '')) return false;
  if (c.city && !lower(i.city).includes(lower(c.city))) return false;
  if (c.worked === 'yes' && !i.worked) return false;
  if (c.worked === 'no' && i.worked) return false;
  if (c.affiliate === 'yes' && i.has_affiliate !== true) return false;
  if (c.affiliate === 'no' && i.has_affiliate === true) return false;
  if (c.portal.length && !c.portal.includes(i.portal_status || 'none')) return false;
  return true;
}

// Grubun o anki üyeleri: kritere uyanlar + elle eklenenler − elle çıkarılanlar.
export function resolveGroup(influencers, criteria, members = []) {
  const c = normalizeCriteria(criteria);
  const inc = new Set(members.filter((m) => m.mode === 'include').map((m) => Number(m.influencer_id)));
  const exc = new Set(members.filter((m) => m.mode === 'exclude').map((m) => Number(m.influencer_id)));
  return influencers.filter((i) => !exc.has(i.id) && (inc.has(i.id) || matchInfluencer(i, c)));
}

// Gönderim listesi: aynı adres bir kez; e-postası olmayan ve e-posta istemeyenler ayrı sayılır.
// Aynı adresli kayıtlarda öncelik: çalışılmış > portal üyesi > en yeni kayıt.
export function toRecipients(list) {
  const rank = (i) => (i.worked ? 4 : 0) + (i.portal_status === 'active' ? 2 : 0);
  const byEmail = new Map();
  let noEmail = 0;
  let optedOut = 0;
  for (const i of list) {
    if (!validEmail(i.email)) { noEmail += 1; continue; }
    if (i.email_opt_out) { optedOut += 1; continue; }
    const e = cleanEmail(i.email);
    const cur = byEmail.get(e);
    if (!cur || rank(i) > rank(cur) || (rank(i) === rank(cur) && i.id > cur.id)) byEmail.set(e, i);
  }
  const recipients = [...byEmail.values()].sort((a, b) => lower(a.full_name).localeCompare(lower(b.full_name), 'tr'));
  return { recipients, noEmail, optedOut, duplicates: list.length - noEmail - optedOut - recipients.length };
}

const nf = (n) => Number(n).toLocaleString('tr-TR');
const range = (label, min, max) => {
  if (min == null && max == null) return null;
  if (min != null && max != null) return `${label} ${nf(min)}–${nf(max)}`;
  return min != null ? `${label} ≥ ${nf(min)}` : `${label} ≤ ${nf(max)}`;
};

// Kriterin okunur özeti (grup listesinde ve duyuru ekranında).
export function describeCriteria(raw) {
  const c = normalizeCriteria(raw);
  if (c.manual_only) return 'Yalnız elle eklenen kişiler';
  const parts = [
    range('IG takipçi', c.ig_min, c.ig_max),
    range('TikTok takipçi', c.tt_min, c.tt_max),
    range('YouTube abone', c.yt_min, null),
    c.er_min != null ? `Etkileşim ≥ %${c.er_min}` : null,
    c.skin.length ? `Cilt: ${c.skin.join(' / ')}` : null,
    c.hair.length ? `Saç: ${c.hair.join(' / ')}` : null,
    c.content.length ? `İçerik: ${c.content.join(' / ')}` : null,
    c.collab === 'barter' ? 'Ürün karşılığı çalışan' : c.collab === 'paid' ? 'Ücretli çalışan' : null,
    c.city ? `Şehir: ${c.city}` : null,
    c.worked === 'yes' ? 'Daha önce çalışıldı' : c.worked === 'no' ? 'Daha önce çalışılmadı' : null,
    c.affiliate === 'yes' ? 'Affiliate anlaşması var' : c.affiliate === 'no' ? 'Affiliate anlaşması yok' : null,
    c.portal.length ? `Portal: ${c.portal.map((p) => PORTAL_STATUS[p]).join(' / ')}` : null,
    c.has_email ? 'E-postası olanlar' : null,
  ].filter(Boolean);
  return parts.join(' · ') || 'Kriter yok (herkes)';
}
