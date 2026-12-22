import { SHOP, gidNumber } from '../../../lib/shopify';
import { ORDERABLE } from '../../../lib/influencerOrder';
import { releaseOrderLock } from '../orderActions';
import OrderPanel from './OrderPanel';

// Başvuru kartındaki "Shopify siparişi" satırı. Onay otomatik sipariş açmaz;
// sipariş yalnız buradaki önizleme onaylanınca oluşur.
const row = { margin: '0 0 10px', padding: '8px 10px', borderRadius: 8, fontSize: 13, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' };
const link = { color: '#0e7490', fontWeight: 600 };
const btn = { padding: '6px 12px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: '#1c1917' };
const saat = (d) => (d ? new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }).format(new Date(d)) : '');

export default function OrderStep({ a, label, primary }) {
  const admin = (path) => `https://${SHOP}/admin/${path}`;

  if (a.shopify_order_id || a.shopify_draft_order_id) {
    const draft = !a.shopify_order_id;
    const href = draft ? admin(`draft_orders/${gidNumber(a.shopify_draft_order_id)}`) : admin(`orders/${gidNumber(a.shopify_order_id)}`);
    return (
      <div style={{ ...row, background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
        <b>{draft ? 'Shopify taslak siparişi' : 'Shopify siparişi'} {a.shopify_order_name}</b>
        <span style={{ color: '#57534e' }}>{saat(a.shopify_order_created_at)}</span>
        <a href={href} target="_blank" rel="noreferrer" style={link}>Shopify’da aç ↗</a>
        {draft && <span style={{ color: '#57534e' }}>Taslak: stok düşmedi, kargo akışına girmedi. Shopify’da siparişe çevirince girer.</span>}
      </div>
    );
  }

  if (a.shopify_order_status === 'creating') {
    return (
      <div style={{ ...row, background: '#fffbeb', border: '1px solid #fde68a' }}>
        <b>Sipariş oluşturma yarıda kalmış olabilir</b>
        <span style={{ color: '#57534e' }}>{a.shopify_order_error || `Başladı: ${saat(a.shopify_order_created_at)}`}</span>
        <a href={admin(`orders?query=${encodeURIComponent(`tag:basvuru-${a.id}`)}`)} target="_blank" rel="noreferrer" style={link}>Siparişlerde ara ↗</a>
        <a href={admin(`draft_orders?query=${encodeURIComponent(`tag:basvuru-${a.id}`)}`)} target="_blank" rel="noreferrer" style={link}>Taslaklarda ara ↗</a>
        <form action={releaseOrderLock}>
          <input type="hidden" name="id" value={a.id} />
          <button style={btn} title="Yalnız Shopify’da bu başvuru için sipariş olmadığını gördüysen">Shopify’da sipariş yok, kilidi kaldır</button>
        </form>
      </div>
    );
  }

  if (!ORDERABLE.includes(a.status)) return null;
  return <OrderPanel appId={a.id} label={label} primary={primary} lastError={a.shopify_order_status === 'failed' ? a.shopify_order_error : null} />;
}
