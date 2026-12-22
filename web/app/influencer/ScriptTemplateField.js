'use client';
import { useRef, useState } from 'react';
import { CTA_GOALS, SCRIPT_HELP } from './scriptTemplate';
import { BRAND } from '../../lib/brand';

// Proje formu "Senaryo" kartı: Hook / Hold / CTA alanları + CTA hedef çipleri + AI önerisi.
// Alanlar kontrolsüz (defaultValue); AI değerleri doğrudan forma yazar, kayıt "Kaydet" ile olur.

const inp = { width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #e7e5e4', fontSize: 13.5, fontFamily: 'inherit', background: '#fff', resize: 'vertical' };
const lbl = { display: 'grid', gap: 4, fontSize: 12.5, color: '#57534e', fontWeight: 600 };
const hint = { fontWeight: 400, color: '#78716c' };
const FIELDS = ['hook_options', 'hold', 'cta'];

function selectedProducts(form) {
  const json = form.elements.namedItem('products_json');
  if (json) {
    try { return JSON.parse(json.value || '[]'); } catch { return []; }
  }
  const plain = form.elements.namedItem('products');
  return String(plain?.value || '').split(',').map((s) => s.trim()).filter(Boolean).map((title) => ({ title }));
}
const checked = (form, name) => [...form.querySelectorAll(`input[type="checkbox"][name="${name}"]`)].filter((b) => b.checked).map((b) => b.value);
const val = (form, name) => String(form.elements.namedItem(name)?.value || '').trim();

export default function ScriptTemplateField({ c }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [goals, setGoals] = useState(() => new Set(c?.cta_goals || []));

  const toggle = (g) => setGoals((s) => {
    const n = new Set(s);
    if (n.has(g)) n.delete(g); else n.add(g);
    return n;
  });

  async function run() {
    const form = ref.current?.closest('form');
    if (!form) return;
    const products = selectedProducts(form);
    if (!products.length) { setMsg({ err: true, text: 'Önce yukarıdan en az bir ürün seç.' }); return; }
    const previous = Object.fromEntries(FIELDS.map((n) => [n, val(form, n)]));
    const isVariation = FIELDS.some((n) => previous[n]);

    setBusy(true); setMsg(null);
    try {
      const r = await fetch('/api/influencer-script', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          products,
          known: {
            title: val(form, 'title'),
            platforms: checked(form, 'platforms'),
            content_types: checked(form, 'content_types'),
            video_seconds_min: val(form, 'video_seconds_min'),
            video_seconds_max: val(form, 'video_seconds_max'),
            skin_types: val(form, 'skin_types'),
            brief: val(form, 'brief'),
            cta_goals: [...goals],
          },
          previous: isVariation ? previous : null,
        }),
      });
      const d = await r.json();
      if (d.error) { setMsg({ err: true, text: d.error }); return; }
      for (const n of FIELDS) {
        const el = form.elements.namedItem(n);
        if (el && d.fields?.[n]) el.value = d.fields[n];
      }
      setMsg({ err: false, text: `${isVariation ? 'Yeni varyasyon yazıldı' : 'Senaryo önerildi'}. Kontrol edip kaydet; beğenmezsen tekrar “Yeni varyasyon” de.` });
    } catch (e) {
      setMsg({ err: true, text: String(e.message || e) });
    } finally {
      setBusy(false);
    }
  }

  const hasAny = FIELDS.some((n) => c?.[n]);

  return (
    <div ref={ref} style={{ display: 'grid', gap: 12 }}>
      {BRAND.ai && <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', padding: '10px 12px', borderRadius: 8, border: '1px solid #ddd6fe', background: '#f5f3ff' }}>
        <span style={{ flex: '1 1 260px', fontSize: 12.5, color: '#57534e' }}>
          Ürünlere, brief'e ve seçtiğin CTA hedeflerine göre 3 hook seçeneği, orta bölüm akışı ve kapanış önerilir. Alanlar doluysa farklı açıdan yeni bir varyasyon yazılır.
        </span>
        <button type="button" onClick={run} disabled={busy}
          style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: busy ? '#c4b5fd' : '#7c3aed', color: '#fff', fontSize: 13, fontWeight: 600, cursor: busy ? 'default' : 'pointer', whiteSpace: 'nowrap' }}>
          {busy ? 'Yazılıyor…' : hasAny ? 'Yeni varyasyon' : 'Senaryoyu AI ile öner'}
        </button>
        {msg && <span style={{ flexBasis: '100%', fontSize: 12.5, color: msg.err ? '#b91c1c' : '#15803d' }} role="status">{msg.text}</span>}
      </div>}

      <label style={lbl}>
        Hook — açılış seçenekleri
        <span style={hint}>{SCRIPT_HELP.hook}</span>
        <textarea name="hook_options" rows={6} defaultValue={c?.hook_options ?? ''} style={inp}
          placeholder={'1) Görüntü: Sabah aynada yakın plan\n   Söz: “Bu kuruluk kışın beni bitiriyordu…”'} />
      </label>
      <label style={lbl}>
        Hold — orta bölüm akışı
        <span style={hint}>{SCRIPT_HELP.hold}</span>
        <textarea name="hold" rows={5} defaultValue={c?.hold ?? ''} style={inp} />
      </label>
      <div style={lbl}>
        CTA hedefi
        <span style={hint}>Influencer'dan videonun sonunda istenen eylem(ler).</span>
        <div className="cta-chips">
          {CTA_GOALS.map((g) => (
            <label key={g} className={goals.has(g) ? 'cta-chip on' : 'cta-chip'}>
              <input type="checkbox" name="cta_goals" value={g} checked={goals.has(g)} onChange={() => toggle(g)} />
              {g}
            </label>
          ))}
        </div>
      </div>
      <label style={lbl}>
        CTA — kapanış cümlesi
        <span style={hint}>{SCRIPT_HELP.cta}</span>
        <textarea name="cta" rows={2} defaultValue={c?.cta ?? ''} style={inp} />
      </label>
    </div>
  );
}
