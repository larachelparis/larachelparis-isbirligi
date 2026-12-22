'use client';
import { useMemo, useState } from 'react';

// Proje formunda "Gönderilecek ürünler": Shopify varyantı + adet seçer.
// Kayıt biçimi (campaigns.products): [{ title, variant_id, product_id, variant_title, sku, qty }]
// Eski kayıtlar yalnız { title } taşır; bozulmadan korunur, sipariş için eşleştirilmesi gerekir.

const norm = (s) => String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
const inp = { padding: '7px 9px', borderRadius: 8, border: '1px solid #e7e5e4', fontSize: 13.5, fontFamily: 'inherit', background: '#fff', boxSizing: 'border-box' };
const tl = (n) => (n == null ? '' : `${Number(n).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} TL`);

function toItem(v, qty = 1) {
  return { title: v.title, variant_id: v.variant_id, product_id: v.product_id, variant_title: v.variant_title, sku: v.sku, qty };
}

// Yalnız başlığı olan eski kayıt, aynı adlı tek varyantlı ürüne otomatik bağlanır.
function initItems(initial, variants) {
  return (initial || []).filter((p) => p && p.title).map((p) => {
    if (p.variant_id) return { ...p, qty: Number(p.qty) > 0 ? Number(p.qty) : 1 };
    const same = variants.filter((v) => norm(v.title) === norm(p.title));
    return same.length === 1 ? toItem(same[0], 1) : { title: p.title, qty: 1 };
  });
}

export default function CampaignProductPicker({ variants = [], initial = [] }) {
  const [items, setItems] = useState(() => initItems(initial, variants));
  const [q, setQ] = useState('');
  const byId = useMemo(() => Object.fromEntries(variants.map((v) => [v.variant_id, v])), [variants]);
  const chosen = new Set(items.map((i) => i.variant_id).filter(Boolean));

  const shown = useMemo(() => {
    const s = norm(q);
    const list = s ? variants.filter((v) => norm(`${v.title} ${v.variant_title || ''} ${v.sku || ''}`).includes(s)) : variants;
    return list.slice(0, 60);
  }, [q, variants]);

  const add = (v) => setItems((cur) => (cur.some((i) => i.variant_id === v.variant_id) ? cur : [...cur, toItem(v)]));
  const remove = (idx) => setItems((cur) => cur.filter((_, i) => i !== idx));
  const setQty = (idx, val) => setItems((cur) => cur.map((it, i) => (i === idx ? { ...it, qty: Math.max(1, Math.min(20, Math.round(Number(val) || 1))) } : it)));
  const total = items.reduce((s, it) => s + (byId[it.variant_id]?.price || 0) * it.qty, 0);
  const unmatched = items.filter((i) => !i.variant_id).length;

  return (
    <div style={{ display: 'grid', gap: 8, fontWeight: 400, color: '#1c1917' }}>
      <input type="hidden" name="products_json" value={JSON.stringify(items)} />

      {items.length === 0 && <p style={{ margin: 0, fontSize: 13, color: '#78716c' }}>Henüz ürün seçilmedi. Aşağıdan arayıp ekle.</p>}
      {items.map((it, idx) => {
        const v = byId[it.variant_id];
        const missing = it.variant_id && !v;
        return (
          <div key={it.variant_id || `eski-${idx}`} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', padding: '8px 10px', border: '1px solid #e7e5e4', borderRadius: 8, background: it.variant_id && !missing ? '#f0fdf4' : '#fffbeb' }}>
            <div style={{ flex: '1 1 220px', minWidth: 0, fontSize: 13.5 }}>
              <b>{it.title}</b>{it.variant_title ? ` — ${it.variant_title}` : ''}
              <div style={{ fontSize: 12, color: '#57534e' }}>
                {!it.variant_id && 'Shopify ürünü eşleşmedi — sipariş açılabilmesi için aşağıdan doğru ürünü ekleyip bu satırı kaldır.'}
                {missing && 'Bu varyant Shopify’da yayında değil ya da silinmiş — kaldırıp yeniden seç.'}
                {v && [it.sku && `Stok kodu ${it.sku}`, tl(v.price), v.stock != null && `stok ${v.stock}`].filter(Boolean).join(' · ')}
              </div>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#57534e' }}>
              Adet
              <input type="number" min={1} max={20} value={it.qty} onChange={(e) => setQty(idx, e.target.value)} style={{ ...inp, width: 64 }} />
            </label>
            <button type="button" onClick={() => remove(idx)} style={{ ...inp, cursor: 'pointer', fontSize: 12.5, fontWeight: 600 }}>Kaldır</button>
          </div>
        );
      })}
      {items.length > 0 && (
        <p style={{ margin: 0, fontSize: 12.5, color: '#57534e' }}>
          {items.length} satır · liste değeri {tl(total)}{unmatched ? ` · ${unmatched} satır Shopify ürününe bağlı değil` : ''}
        </p>
      )}

      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ürün adı ya da stok kodu ara…" style={{ ...inp, width: '100%' }}
        onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} />
      <div style={{ maxHeight: 240, overflowY: 'auto', border: '1px solid #e7e5e4', borderRadius: 8, background: '#fff' }}>
        {shown.map((v) => {
          const on = chosen.has(v.variant_id);
          return (
            <button type="button" key={v.variant_id} onClick={() => add(v)} disabled={on}
              style={{ display: 'flex', gap: 8, width: '100%', textAlign: 'left', padding: '7px 10px', border: 'none', borderBottom: '1px solid #f5f5f4', background: on ? '#f5f5f4' : '#fff', cursor: on ? 'default' : 'pointer', fontSize: 13, fontFamily: 'inherit', color: on ? '#a8a29e' : '#1c1917' }}>
              <span style={{ flex: 1, minWidth: 0 }}>{v.title}{v.variant_title ? ` — ${v.variant_title}` : ''}</span>
              <span style={{ color: '#78716c', whiteSpace: 'nowrap' }}>{[tl(v.price), v.stock != null && `stok ${v.stock}`].filter(Boolean).join(' · ')}{on ? ' · eklendi' : ''}</span>
            </button>
          );
        })}
        {shown.length === 0 && <p style={{ margin: 0, padding: '8px 10px', fontSize: 13, color: '#78716c' }}>Eşleşen ürün yok.</p>}
      </div>
      {variants.length > shown.length && !q && <p style={{ margin: 0, fontSize: 12, color: '#78716c' }}>İlk {shown.length} varyant gösteriliyor; diğerleri için ara.</p>}
    </div>
  );
}
