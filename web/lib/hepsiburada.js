// Hepsiburada Marketplace API — fiyat yazma (YALNIZ onaylı fiyat eşitleme için kullanılır).
const MID = process.env.HB_MERCHANT_ID;
const SECRET = process.env.HB_SECRET_KEY;
const UA = process.env.HB_USER_AGENT;
const SFX = (process.env.HB_ENV || 'live').toLowerCase() === 'sit' ? '-sit' : '';
const LIST = `https://listing-external${SFX}.hepsiburada.com`;

const auth = () => 'Basic ' + Buffer.from(`${MID}:${SECRET}`).toString('base64');
export const hbReady = () => Boolean(MID && SECRET && UA);

/** Listing fiyatlarını günceller. items: [{hepsiburadaSku, merchantSku, price}] -> trackingId */
export async function hbUpdatePrices(items) {
  if (!hbReady()) throw new Error('HB kimlik bilgileri eksik');
  const r = await fetch(`${LIST}/listings/merchantid/${MID}/price-uploads`, {
    method: 'POST',
    headers: { Authorization: auth(), 'User-Agent': UA, 'Content-Type': 'application/json' },
    body: JSON.stringify(items),
  });
  const txt = await r.text();
  let d; try { d = JSON.parse(txt); } catch { d = { raw: txt }; }
  if (!r.ok) throw new Error(d.message || d.raw || `HB HTTP ${r.status}`);
  return d.id || d.trackingId || JSON.stringify(d);
}

/** Fiyat güncelleme isteğinin durumu (Done/Ready + hatalar) */
export async function hbPriceStatus(id) {
  const r = await fetch(`${LIST}/listings/merchantid/${MID}/price-uploads/id/${id}`, {
    headers: { Authorization: auth(), 'User-Agent': UA },
  });
  return r.json();
}
