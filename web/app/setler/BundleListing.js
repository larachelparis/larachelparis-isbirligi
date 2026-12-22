'use client';
import { useState } from 'react';

const kutu = { width: '100%', padding: 9, borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 12,
  lineHeight: 1.55, fontFamily: 'ui-monospace, monospace', resize: 'vertical', background: '#fafaf9', boxSizing: 'border-box' };
const btn = (on) => ({ padding: '3px 10px', borderRadius: 6, border: '1px solid ' + (on ? '#bbf7d0' : '#e7e5e4'),
  background: on ? '#f0fdf4' : '#fff', color: on ? '#16a34a' : '#1c1917', fontSize: 11.5, cursor: 'pointer', whiteSpace: 'nowrap' });

export default function BundleListing({ urunler, senaryoAd, senaryoAciklama, indirim }) {
  const [acik, setAcik] = useState(false);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [d, setD] = useState(null);
  const [hata, setHata] = useState('');
  const [kopya, setKopya] = useState('');
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [sonuc, setSonuc] = useState(null);

  // CANLI mağazaya yazar — onay diyaloğu zorunlu, ürün TASLAK olarak açılır
  async function shopifyeGonder() {
    if (!d) return;
    const ad = d.webBaslik || d.tyBaslik;
    if (!confirm(`Web sitesinde (Shopify) TASLAK ürün oluşturulacak:\n\n"${ad}"\nFiyat: ${d.setFiyat ?? '—'}₺\n\nTaslak olarak açılır, yayına alınmaz. Onaylıyor musun?`)) return;
    setGonderiliyor(true); setHata('');
    try {
      const r = await fetch('/api/bundle-create', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d),
      });
      const j = await r.json();
      if (j.error) setHata(j.error); else setSonuc(j);
    } catch (e) { setHata(String(e.message || e)); }
    setGonderiliyor(false);
  }

  async function uret() {
    setYukleniyor(true); setHata(''); setD(null);
    try {
      const r = await fetch('/api/bundle-listing', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ urunler, senaryo_ad: senaryoAd, senaryo_aciklama: senaryoAciklama, indirim }),
      });
      const j = await r.json();
      if (j.error) setHata(j.error); else { setD(j); setAcik(true); }
    } catch (e) { setHata(String(e.message || e)); }
    setYukleniyor(false);
  }

  const isaret = (k) => { setKopya(k); setTimeout(() => setKopya(''), 1800); };
  const kopyala = (t, k) => { navigator.clipboard.writeText(t || ''); isaret(k); };
  async function kopyalaZengin(html, k) {
    try {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([html], { type: 'text/plain' }),
      })]);
      isaret(k);
    } catch { kopyala(html, k); }
  }

  const Alan = ({ etiket, deger, k, satir = 2, ipucu, zengin }) => (
    <div style={{ marginTop: 9 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 3 }}>
        <span style={{ fontSize: 11.5, fontWeight: 600 }}>{etiket}</span>
        <span style={{ display: 'flex', gap: 5 }}>
          {zengin && <button onClick={() => kopyalaZengin(deger, k + 'r')} style={btn(kopya === k + 'r')}>
            {kopya === k + 'r' ? '✓' : 'Biçimli'}</button>}
          <button onClick={() => kopyala(deger, k)} style={btn(kopya === k)}>{kopya === k ? '✓ Kopyalandı' : 'Kopyala'}</button>
        </span>
      </div>
      {ipucu && <p style={{ margin: '0 0 3px', fontSize: 10.5, color: '#a8a29e' }}>{ipucu}</p>}
      <textarea readOnly value={deger || ''} rows={satir} style={kutu} />
    </div>
  );

  return (
    <div style={{ marginTop: 9, paddingTop: 8, borderTop: '1px solid #f5f5f4' }}>
      {!d && (
        <button onClick={uret} disabled={yukleniyor}
          style={{ padding: '5px 12px', borderRadius: 7, border: 'none', background: yukleniyor ? '#a8a29e' : '#7c3aed',
            color: '#fff', fontSize: 12, fontWeight: 500, cursor: yukleniyor ? 'default' : 'pointer' }}>
          {yukleniyor ? 'Hazırlanıyor… (~30 sn)' : '📝 Listing oluştur'}
        </button>
      )}
      {hata && <p style={{ color: '#dc2626', fontSize: 12, margin: '6px 0 0' }}>⚠ {hata}</p>}

      {d && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: '#16a34a' }}>Listing hazır</span>
            <button onClick={() => setAcik(!acik)} style={btn(false)}>{acik ? 'Gizle' : 'Göster'}</button>
          </div>

          {acik && (
            <>
              <div style={{ marginTop: 8, padding: 9, borderRadius: 8, background: '#f5f3ff', fontSize: 12, color: '#4c1d95' }}>
                <b>Fiyat:</b> bileşen toplamı {Number(d.toplam || 0).toLocaleString('tr-TR')}₺ →{' '}
                <b>set {Number(d.setFiyat || 0).toLocaleString('tr-TR')}₺</b> (%{d.indirim} indirim)
                <div style={{ marginTop: 4, fontSize: 11, color: '#6d28d9' }}>
                  {d.bilesenler.map((b) => `${b.ad.split('/')[0].trim()}${b.fiyat ? ` (${b.fiyat}₺)` : ''}`).join('  +  ')}
                </div>
              </div>

              <Alan etiket="Trendyol başlığı" deger={d.tyBaslik} k="ty" satir={2}
                ipucu={`${(d.tyBaslik || '').length}/100 karakter`} />
              <Alan etiket="Hepsiburada başlığı" deger={d.hbBaslik} k="hb" satir={2}
                ipucu={`${(d.hbBaslik || '').length}/100 karakter`} />
              <Alan etiket="Web sitesi başlığı" deger={d.webBaslik} k="web" satir={2} />
              <Alan etiket="Kısa satış vaadi" deger={d.kisa} k="kisa" satir={2} />
              <Alan etiket="Madde işaretleri" deger={d.maddeler} k="mad" satir={5}
                ipucu="Pazaryeri özellik/fayda alanına" />
              <Alan etiket="Ürün açıklaması (HTML)" deger={d.aciklamaHtml} k="acik" satir={9} zengin
                ipucu="Shopify/HB açıklama alanı. Görsel editöre 'Biçimli', kod görünümüne 'Kopyala'." />
              <Alan etiket="Kullanım sırası" deger={d.kullanim} k="kul" satir={2} />
              <Alan etiket="SEO başlığı" deger={d.metaBaslik} k="mb" satir={1}
                ipucu={`${(d.metaBaslik || '').length}/60 karakter`} />
              <Alan etiket="SEO açıklaması" deger={d.metaAciklama} k="ma" satir={2}
                ipucu={`${(d.metaAciklama || '').length}/160 karakter`} />
              <Alan etiket="Anahtar kelimeler" deger={d.anahtar} k="ak" satir={2} />
              <Alan etiket="Kategori" deger={d.kategori} k="kat" satir={1} />
              <Alan etiket="Stok kodu (öneri)" deger={d.stokKodu} k="sk" satir={1}
                ipucu="Barkod pazaryerinde yeni set için ayrıca üretilmeli" />

              {/* Shopify'a TASLAK olarak gönder — canlı yazma, ürün başına onayla */}
              <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px dashed #e7e5e4' }}>
                {!sonuc ? (
                  <>
                    <button onClick={shopifyeGonder} disabled={gonderiliyor}
                      style={{ padding: '6px 13px', borderRadius: 7, border: 'none',
                        background: gonderiliyor ? '#a8a29e' : '#16a34a', color: '#fff', fontSize: 12, fontWeight: 600,
                        cursor: gonderiliyor ? 'default' : 'pointer' }}>
                      {gonderiliyor ? 'Gönderiliyor…' : '🛒 Web sitesinde TASLAK ürün oluştur'}
                    </button>
                    <p style={{ margin: '5px 0 0', fontSize: 11, color: '#a8a29e' }}>
                      Shopify’da <b>taslak</b> olarak açılır — yayına alınmaz, mevcut ürünler değişmez.
                      Görselleri ve stok ayarını sen ekleyip yayınlarsın.
                    </p>
                  </>
                ) : (
                  <div style={{ padding: 9, borderRadius: 8, background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                    <p style={{ margin: 0, fontSize: 12.5, color: '#166534' }}>
                      ✓ Taslak ürün oluşturuldu: <b>{sonuc.baslik}</b>
                    </p>
                    {sonuc.fiyatUyari && (
                      <p style={{ margin: '4px 0 0', fontSize: 11.5, color: '#b45309' }}>⚠ Fiyat/SKU yazılamadı: {sonuc.fiyatUyari}</p>
                    )}
                    <a href={sonuc.adminUrl} target="_blank" rel="noreferrer"
                      style={{ display: 'inline-block', marginTop: 5, fontSize: 12, color: '#16a34a', fontWeight: 600 }}>
                      Shopify’da aç → düzenle ve yayınla
                    </a>
                  </div>
                )}
              </div>

              <p style={{ margin: '10px 0 0', fontSize: 11, color: '#a8a29e', lineHeight: 1.5 }}>
                Not: Bu içerik taslaktır — yayına almadan önce fiyat, stok ve iddiaları kontrol et.
                Set olarak yeni ürün açıyorsan barkodu kendin üretmelisin; bileşenlerin barkodu kullanılmaz.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
