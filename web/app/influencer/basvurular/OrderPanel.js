'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { previewApplicationOrder, createApplicationOrder } from '../orderActions';
import { TR_PROVINCES } from '../../../lib/influencerOrder';

const btn = { padding: '6px 12px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: '#1c1917' };
const primary = { ...btn, background: '#1c1917', borderColor: '#1c1917', color: '#fff' };
const off = { ...btn, background: '#e7e5e4', borderColor: '#e7e5e4', color: '#a8a29e', cursor: 'not-allowed' };
const inp = { padding: '6px 8px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 13, fontFamily: 'inherit', background: '#fff', minWidth: 0, width: '100%', boxSizing: 'border-box' };
const lbl = { display: 'grid', gap: 3, fontSize: 12, color: '#57534e', fontWeight: 600 };
const box = (bg, bd) => ({ margin: '0 0 8px', padding: '8px 10px', borderRadius: 8, background: bg, border: `1px solid ${bd}`, fontSize: 13 });
const para = (n, c) => `${Number(n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${c === 'TRY' ? 'TL' : c}`;

const MODE_TEXT = {
  draft: 'Shopify’da TASLAK sipariş oluşur: stok düşmez, kargo akışına girmez. Göndermek için Shopify’da siparişe çevirmen gerekir.',
  order: 'Shopify’da GERÇEK sipariş oluşur (ödendi, 0 TL): stok düşer ve sipariş kargo akışına girer.',
};

export default function OrderPanel({ appId, lastError, label = 'Shopify siparişi oluştur', primary: big = false }) {
  const router = useRouter();
  const [pv, setPv] = useState(null);       // son önizleme
  const [ship, setShip] = useState(null);   // düzenlenebilir teslimat alanları
  const [dirty, setDirty] = useState(false);
  const [oversell, setOversell] = useState(false);
  const [sure, setSure] = useState(false);
  const [done, setDone] = useState(null);
  const [fatal, setFatal] = useState(null);
  const [pending, start] = useTransition();

  const take = (r) => {
    if (r?.fatal) { setFatal(r.fatal); return; }
    if (r?.done) { setDone(r); router.refresh(); return; }
    setFatal(null); setPv(r); setShip(r.shipping); setDirty(false); setSure(false);
  };
  const preview = (s = null, ov = oversell) => start(async () => take(await previewApplicationOrder(appId, s, ov)));
  const create = () => start(async () => take(await createApplicationOrder(appId, ship, oversell)));
  const edit = (k, v) => { setShip((cur) => ({ ...cur, [k]: v })); setDirty(true); setSure(false); };

  if (done) {
    return (
      <div style={box('#f0fdf4', '#bbf7d0')}>
        <b>{done.mode === 'order' ? 'Shopify siparişi' : 'Shopify taslak siparişi'} {done.name} oluşturuldu.</b>
        {done.total ? ` Toplam: ${done.total}.` : ''}
        {done.saveError && <div style={{ color: '#b91c1c', marginTop: 4 }}>{done.saveError}</div>}
      </div>
    );
  }

  if (!pv && !fatal) {
    return (
      <div style={{ margin: '0 0 10px', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" onClick={() => preview()} disabled={pending} style={pending ? off : big ? { ...btn, background: '#0e7490', borderColor: '#0e7490', color: '#fff' } : { ...btn, borderColor: '#0e7490', color: '#0e7490' }}>
          {pending ? 'Önizleme hazırlanıyor…' : label}
        </button>
        <span style={{ fontSize: 12.5, color: '#78716c' }}>Önce sipariş önizlemesi açılır; sen onaylamadan Shopify’da sipariş oluşmaz.</span>
        {lastError && <span style={{ fontSize: 12.5, color: '#b91c1c', flexBasis: '100%' }}>Son deneme başarısız: {lastError}</span>}
      </div>
    );
  }

  if (fatal) {
    return (
      <div style={box('#fef2f2', '#fecaca')}>
        <b style={{ color: '#b91c1c' }}>Sipariş oluşturulamıyor</b>
        <div>{fatal}</div>
        <button type="button" onClick={() => { setFatal(null); setPv(null); router.refresh(); }} style={{ ...btn, marginTop: 6 }}>Kapat</button>
      </div>
    );
  }

  const total = pv.lines.reduce((s, l) => s + (l.price || 0) * l.qty, 0);
  const blocked = pv.errors.length > 0;
  const canCreate = !blocked && !dirty && sure && !pending;

  return (
    <div style={{ margin: '0 0 12px', padding: 12, borderRadius: 10, border: '1px solid #a5f3fc', background: '#ecfeff' }}>
      <b style={{ fontSize: 14 }}>Shopify siparişi önizlemesi</b>
      <p style={{ margin: '2px 0 10px', fontSize: 12.5, color: '#155e75' }}>
        {MODE_TEXT[pv.mode]} Müşteriye Shopify’dan sipariş ya da fatura e-postası gönderilmez. Mağaza: {pv.shop}
      </p>

      {blocked && (
        <div style={box('#fef2f2', '#fecaca')}>
          <b style={{ color: '#b91c1c' }}>Sipariş oluşturulamaz — önce şunlar çözülmeli:</b>
          <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{pv.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
          {pv.unmatched && pv.campaignId && (
            <a href={`/influencer/projeler/${pv.campaignId}`} target="_blank" rel="noreferrer" style={{ ...btn, display: 'inline-block', marginTop: 8, textDecoration: 'none', borderColor: '#0e7490', color: '#0e7490' }}>
              Projeyi aç, ürünleri Shopify’dan seç ↗
            </a>
          )}
          {pv.unmatched && <div style={{ marginTop: 6, color: '#57534e' }}>Projeyi kaydettikten sonra burada “Önizlemeyi güncelle”ye bas.</div>}
        </div>
      )}
      {pv.warnings.length > 0 && (
        <div style={box('#fffbeb', '#fde68a')}>
          <b>Dikkat</b>
          <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{pv.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
        </div>
      )}

      <div style={box('#fff', '#e7e5e4')}>
        <b>Ürünler</b>
        {pv.lines.length === 0 && <div style={{ color: '#78716c' }}>Sipariş satırı yok.</div>}
        {pv.lines.map((l) => (
          <div key={l.variant_id} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '4px 0', borderTop: '1px solid #f5f5f4' }}>
            <span style={{ flex: '1 1 200px', minWidth: 0 }}>{l.qty} × {l.title}{l.variant_title ? ` — ${l.variant_title}` : ''}{l.sku ? ` (${l.sku})` : ''}{l.bundle && <span style={{ color: '#78716c' }}> · setten: {l.bundle}</span>}</span>
            <span style={{ color: l.short ? '#b91c1c' : '#57534e', fontWeight: l.short ? 700 : 400 }}>stok {l.stock ?? '–'}</span>
            <span style={{ color: '#57534e' }}>{para((l.price || 0) * l.qty, pv.currency)}</span>
          </div>
        ))}
        <div style={{ borderTop: '1px solid #e7e5e4', marginTop: 4, paddingTop: 4, color: '#57534e' }}>
          Liste değeri {para(total, pv.currency)} · %100 indirim · kargo 0 · <b style={{ color: '#1c1917' }}>müşteriden alınacak: {para(0, pv.currency)}</b>
        </div>
      </div>

      {ship && (
        <div style={box('#fff', '#e7e5e4')}>
          <b>Teslimat</b>
          <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', marginTop: 6 }}>
            <label style={lbl}>Ad<input style={inp} value={ship.first_name} onChange={(e) => edit('first_name', e.target.value)} /></label>
            <label style={lbl}>Soyad<input style={inp} value={ship.last_name} onChange={(e) => edit('last_name', e.target.value)} /></label>
            <label style={lbl}>Telefon<input style={inp} value={ship.phone} onChange={(e) => edit('phone', e.target.value)} inputMode="tel" /></label>
            <label style={{ ...lbl, gridColumn: '1 / -1' }}>Açık adres<textarea style={{ ...inp, resize: 'vertical' }} rows={2} value={ship.address1} onChange={(e) => edit('address1', e.target.value)} /></label>
            <label style={lbl}>İlçe<input style={inp} value={ship.district} onChange={(e) => edit('district', e.target.value)} /></label>
            <label style={lbl}>İl
              <select style={inp} value={ship.province_code} onChange={(e) => edit('province_code', e.target.value)}>
                <option value="">Seç…</option>
                {TR_PROVINCES.slice().sort((a, b) => a[1].localeCompare(b[1], 'tr')).map(([c, n]) => <option key={c} value={c}>{n}</option>)}
              </select>
            </label>
            <label style={lbl}>Posta kodu<input style={inp} value={ship.zip} onChange={(e) => edit('zip', e.target.value)} inputMode="numeric" /></label>
          </div>
          <div style={{ marginTop: 6, color: '#57534e' }}>E-posta: {pv.email || 'yok'} · Düzeltmeler yalnız bu siparişe uygulanır; influencer kaydı değişmez.</div>
        </div>
      )}

      <div style={box('#fff', '#e7e5e4')}>
        <b>Sipariş notu</b>
        <div>{pv.note}</div>
        <div style={{ color: '#57534e', marginTop: 2 }}>Etiketler: {pv.tags.join(', ')}</div>
      </div>

      <details style={{ marginBottom: 10, fontSize: 12.5 }}>
        <summary style={{ cursor: 'pointer', color: '#155e75', fontWeight: 600 }}>Shopify’a gönderilecek veri</summary>
        <div style={{ color: '#57534e', margin: '4px 0' }}>{pv.endpoint}</div>
        <pre style={{ margin: 0, padding: 10, background: '#1c1917', color: '#e7e5e4', borderRadius: 8, overflowX: 'auto', fontSize: 11.5, maxHeight: 320 }}>{JSON.stringify(pv.body.variables, null, 2)}</pre>
      </details>

      {pv.hasShort && pv.mode === 'order' && (
        <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13, marginBottom: 8 }}>
          <input type="checkbox" checked={oversell} onChange={(e) => { setOversell(e.target.checked); preview(ship, e.target.checked); }} />
          Stok yetersiz olsa da oluştur (stok eksiye düşer)
        </label>
      )}
      {!blocked && !dirty && (
        <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13, marginBottom: 8 }}>
          <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />
          Ürünleri, adresi ve notu kontrol ettim
        </label>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {dirty || blocked ? (
          <button type="button" onClick={() => preview(ship)} disabled={pending} style={pending ? off : primary}>{pending ? 'Güncelleniyor…' : 'Önizlemeyi güncelle'}</button>
        ) : (
          <button type="button" onClick={create} disabled={!canCreate} style={canCreate ? { ...primary, background: '#16a34a', borderColor: '#16a34a' } : off}>
            {pending ? 'Oluşturuluyor…' : pv.mode === 'order' ? 'Siparişi oluştur' : 'Taslak siparişi oluştur'}
          </button>
        )}
        <button type="button" onClick={() => { setPv(null); setShip(null); }} disabled={pending} style={btn}>Vazgeç</button>
      </div>
    </div>
  );
}
