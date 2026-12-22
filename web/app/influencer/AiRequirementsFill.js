'use client';
import { useRef, useState } from 'react';
import { BRAND } from '../../lib/brand';

// Proje formu: seçilen ürünlere göre isterleri (içerik, aranan profil, brief) AI ile doldurur.
// Form alanları kontrolsüz (defaultValue) olduğu için değerler doğrudan forma yazılır;
// kayıt yine "Kaydet" ile olur.

const TEXT_FIELDS = ['summary', 'video_seconds_min', 'video_seconds_max', 'content_count', 'delivery_days',
  'min_followers', 'skin_types', 'hair_types', 'brief', 'dos', 'donts', 'hashtags'];
const CHECK_FIELDS = ['platforms', 'content_types'];

function selectedProducts(form) {
  const json = form.elements.namedItem('products_json');
  if (json) {
    try { return JSON.parse(json.value || '[]'); } catch { return []; }
  }
  const plain = form.elements.namedItem('products');
  return String(plain?.value || '').split(',').map((s) => s.trim()).filter(Boolean).map((title) => ({ title }));
}

const boxes = (form, name) => [...form.querySelectorAll(`input[type="checkbox"][name="${name}"]`)];

export default function AiRequirementsFill() {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [notes, setNotes] = useState('');

  async function run() {
    const form = ref.current?.closest('form');
    if (!form) return;
    const products = selectedProducts(form);
    if (!products.length) { setMsg({ err: true, text: 'Önce yukarıdan en az bir ürün seç.' }); return; }

    const filled = TEXT_FIELDS.filter((n) => String(form.elements.namedItem(n)?.value || '').trim());
    if (filled.length && !window.confirm('İsterler alanlarının bazıları dolu. AI önerisi bunların üzerine yazılsın mı? (Kaydetmeden önce yine düzenleyebilirsin.)')) return;

    setBusy(true); setMsg(null);
    try {
      const known = {
        title: form.elements.namedItem('title')?.value || '',
        collab_type: form.elements.namedItem('collab_type')?.value || 'barter',
        platforms: boxes(form, 'platforms').filter((b) => b.checked).map((b) => b.value),
        notes,
      };
      const r = await fetch('/api/influencer-requirements', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ products, known }),
      });
      const d = await r.json();
      if (d.error) { setMsg({ err: true, text: d.error }); return; }
      const f = d.fields || {};
      let n = 0;
      for (const name of TEXT_FIELDS) {
        const el = form.elements.namedItem(name);
        const v = f[name];
        if (!el || v == null || v === '') continue;
        el.value = String(v);
        n += 1;
      }
      for (const name of CHECK_FIELDS) {
        const want = new Set(f[name] || []);
        if (!want.size) continue;
        boxes(form, name).forEach((b) => { b.checked = want.has(b.value); });
        n += 1;
      }
      setMsg({ err: false, text: `${n} alan dolduruldu${d.usedDetails ? ` (${d.usedDetails} ürünün Shopify açıklaması kullanıldı)` : ''}. Aşağıda kontrol edip kaydet.` });
    } catch (e) {
      setMsg({ err: true, text: String(e.message || e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={ref} style={{ display: 'grid', gap: 8, padding: '10px 12px', borderRadius: 8, border: '1px solid #ddd6fe', background: '#f5f3ff' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500}
          placeholder={`AI'ya ek not (isteğe bağlı) — ör. ${BRAND.ex.aiNote}`}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } }}
          style={{ flex: '1 1 260px', padding: '7px 9px', borderRadius: 8, border: '1px solid #e7e5e4', fontSize: 13, fontFamily: 'inherit', background: '#fff' }} />
        <button type="button" onClick={run} disabled={busy}
          style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: busy ? '#c4b5fd' : '#7c3aed', color: '#fff', fontSize: 13, fontWeight: 600, cursor: busy ? 'default' : 'pointer', whiteSpace: 'nowrap' }}>
          {busy ? 'Hazırlanıyor…' : 'İsterleri AI ile doldur'}
        </button>
      </div>
      <span style={{ fontSize: 12, fontWeight: 400, color: '#57534e' }}>
        Seçilen ürünlere göre kısa açıklama, platform, içerik tipi, süre, aranan profil, brief, yapılacaklar/yapılmayacaklar ve etiketler önerilir. Ücret, kontenjan, tarih ve kullanım hakları değişmez.
      </span>
      {msg && <span style={{ fontSize: 12.5, fontWeight: 400, color: msg.err ? '#b91c1c' : '#15803d' }}>{msg.text}</span>}
    </div>
  );
}
