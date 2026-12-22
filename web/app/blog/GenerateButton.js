'use client';
import { useState } from 'react';

const box = { width: '100%', padding: 10, borderRadius: 8, border: '1px solid #e7e5e4', fontSize: 12.5, lineHeight: 1.6, fontFamily: 'ui-monospace, monospace', resize: 'vertical', background: '#fafaf9', boxSizing: 'border-box' };
const btn = (on) => ({ padding: '4px 12px', borderRadius: 6, border: '1px solid ' + (on ? '#bbf7d0' : '#e7e5e4'), background: on ? '#f0fdf4' : '#fff', color: on ? '#16a34a' : '#1c1917', fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap' });

export default function GenerateButton({ idea }) {
  const [loading, setLoading] = useState(false);
  const [a, setA] = useState(null);          // {title, metaDescription, excerpt, tags, bodyHtml, faq, schema, kelime, warning}
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState('');

  async function gen() {
    setLoading(true); setErr(''); setA(null); setCopied('');
    try {
      const r = await fetch('/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(idea) });
      const d = await r.json();
      if (d.error) setErr(d.error); else setA(d);
    } catch (e) { setErr('Hata: ' + (e.message || e)); }
    setLoading(false);
  }

  const flag = (k) => { setCopied(k); setTimeout(() => setCopied(''), 2000); };
  function copyText(txt, k) { navigator.clipboard.writeText(txt || ''); flag(k); }
  // Biçimli kopyala: panoya text/html olarak koyar → Shopify'ın görsel editörüne
  // yapıştırınca başlıklar/listeler/linkler biçimiyle gelir (HTML kodu görünmez).
  async function copyRich(html, k) {
    try {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([html], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      flag(k);
    } catch {
      copyText(html, k);   // tarayıcı desteklemiyorsa düz kopyala
    }
  }

  const Alan = ({ etiket, deger, k, ipucu, satir = 2, rich }) => (
    <div style={{ marginTop: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: '#1c1917' }}>{etiket}</span>
        <span style={{ display: 'flex', gap: 6 }}>
          {rich && <button onClick={() => copyRich(deger, k + 'r')} style={btn(copied === k + 'r')} title="Shopify'ın görsel (WYSIWYG) editörüne yapıştırmak için">
            {copied === k + 'r' ? '✓ Kopyalandı' : 'Biçimli kopyala'}</button>}
          <button onClick={() => copyText(deger, k)} style={btn(copied === k)}>
            {copied === k ? '✓ Kopyalandı' : rich ? 'HTML kodu kopyala' : 'Kopyala'}</button>
        </span>
      </div>
      {ipucu && <p style={{ margin: '0 0 4px', fontSize: 11.5, color: '#78716c' }}>{ipucu}</p>}
      <textarea readOnly value={deger || ''} rows={satir} style={box} />
    </div>
  );

  return (
    <div style={{ marginTop: 8 }}>
      <button onClick={gen} disabled={loading}
        style={{ padding: '6px 14px', borderRadius: 7, border: 'none', background: loading ? '#a8a29e' : '#16a34a', color: '#fff', fontSize: 13, fontWeight: 500, cursor: loading ? 'default' : 'pointer' }}>
        {loading ? 'Yazılıyor… (~40 sn)' : '✍️ Yazıyı oluştur'}
      </button>
      {err && <p style={{ color: '#dc2626', fontSize: 13, margin: '8px 0 0' }}>{err}</p>}

      {a && (
        <div style={{ marginTop: 12, padding: 12, borderRadius: 10, border: '1px solid #e7e5e4', background: '#fff' }}>
          <p style={{ margin: '0 0 2px', fontSize: 12.5, fontWeight: 600, color: '#16a34a' }}>
            Shopify’a hazır · {a.kelime || 0} kelime
          </p>
          <p style={{ margin: '0 0 8px', fontSize: 11.5, color: '#78716c' }}>
            Shopify → <b>Online Mağaza → Blog yazıları → Yazı ekle</b>. Aşağıdaki alanları birebir karşılığına yapıştır.
            Gövde için <b>Biçimli kopyala</b> yeterli; kod görünümünü tercih edersen <b>HTML kodu kopyala</b> deyip
            editörün <code>&lt;/&gt;</code> düğmesine bas.
          </p>
          {a.warning && <p style={{ margin: '0 0 8px', fontSize: 12, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 6, padding: '6px 8px' }}>⚠ {a.warning}</p>}

          <Alan etiket="1) Başlık" deger={a.title} k="t" satir={1}
            ipucu="Shopify'daki “Başlık” alanı. Sayfanın H1'i bu olur — gövdede ikinci bir H1 yok." />

          <Alan etiket="2) Gövde (içerik)" deger={a.bodyHtml} k="b" satir={10} rich
            ipucu="Shopify'daki “İçerik” alanı. H2/H3, listeler, linkler, SSS ve Kaynakça dahil." />

          <Alan etiket="3) Meta açıklaması" deger={a.metaDescription} k="m" satir={2}
            ipucu={`Arama motoru listelemesi → “Açıklama”. ${(a.metaDescription || '').length}/160 karakter.`} />

          {a.excerpt && <Alan etiket="4) Özet" deger={a.excerpt} k="e" satir={2}
            ipucu="Blog listesinde görünen kısa özet (Shopify’da “Alıntı/Excerpt”; temanız destekliyorsa)." />}

          {(a.tags || []).length > 0 && <Alan etiket="5) Etiketler" deger={(a.tags || []).join(', ')} k="g" satir={1}
            ipucu="Shopify'daki “Etiketler” alanına virgülle yapıştır." />}

          {a.schema && (
            <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px dashed #e7e5e4' }}>
              <Alan etiket="6) Schema (JSON-LD) — isteğe bağlı" deger={a.schema} k="s" satir={6}
                ipucu="Google'da SSS zengin sonucu çıkma şansı için. Gövdenin EN SONUNA, HTML kod görünümünde (</>) yapıştır. Yapıştırdıktan sonra BURAYA_YAZI_URL yazan yeri yazının gerçek adresiyle değiştir. Not: Bazı temalar zaten Article schema basar; SSS kısmı asıl değeri katar." />
            </div>
          )}

          {(a.faq || []).length > 0 && (
            <p style={{ margin: '10px 0 0', fontSize: 11.5, color: '#78716c' }}>
              {a.faq.length} SSS sorusu gövdeye ve schema'ya eklendi.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
