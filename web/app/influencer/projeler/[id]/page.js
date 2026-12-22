import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/server';
import SaveButton from '../../../SaveButton';
import { listShopifyVariants, shopifyToken } from '../../../../lib/shopify';
import CampaignProductPicker from '../../CampaignProductPicker';
import CoverImageField from '../../CoverImageField';
import AiRequirementsFill from '../../AiRequirementsFill';
import ScriptTemplateField from '../../ScriptTemplateField';
import { saveCampaign } from '../../portalActions';
import { PLATFORMS, CONTENT_TYPES, CAMPAIGN_STATUS } from '../../portalLabels';
import { BRAND } from '../../../../lib/brand';

export const dynamic = 'force-dynamic';

const inp = { width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #e7e5e4', fontSize: 13.5, fontFamily: 'inherit', background: '#fff' };
const lbl = { display: 'grid', gap: 4, fontSize: 12.5, color: '#57534e', fontWeight: 600 };
const grid = { display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' };
const h2 = { fontSize: 14, margin: '0 0 10px' };
const check = { display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 400, color: '#1c1917' };

function Field({ label, name, c, hint, ...props }) {
  return (
    <label style={lbl}>
      {label}
      <input name={name} defaultValue={c?.[name] ?? ''} style={inp} {...props} />
      {hint && <span style={{ fontWeight: 400, color: '#78716c' }}>{hint}</span>}
    </label>
  );
}

function Area({ label, name, c, rows = 4, ...props }) {
  return (
    <label style={lbl}>
      {label}
      <textarea name={name} rows={rows} defaultValue={c?.[name] ?? ''} style={{ ...inp, resize: 'vertical' }} {...props} />
    </label>
  );
}

export default async function ProjeForm({ params }) {
  const supabase = createClient();
  const isNew = params.id === 'yeni';
  let c = null;
  if (!isNew) {
    const id = Number(params.id);
    if (!Number.isInteger(id)) notFound();
    const { data } = await supabase.from('campaigns').select('*').eq('id', id).maybeSingle();
    if (!data) notFound();
    c = data;
  }
  // Ürünler Shopify'dan gelir: siparişe satır ekleyebilmek için varyant kimliği gerekir.
  let variants = [];
  let shopifyError = null;
  try {
    variants = await listShopifyVariants(await shopifyToken());
  } catch (e) {
    shopifyError = String(e.message || e);
  }
  const has = (arr, v) => (c?.[arr] || []).includes(v);

  return (
    <>
      <h1 className="h1" style={{ marginBottom: 10 }}>{isNew ? 'Yeni proje' : 'Projeyi düzenle'}</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        {isNew
          ? 'Proje taslak olarak kaydedilir. Proje listesinden “Yayınla” dediğinde portalda görünür.'
          : `Durum: ${CAMPAIGN_STATUS[c.status]}. Yayındaki projede yaptığın değişiklik portalda hemen görünür.`}
      </p>

      <form action={saveCampaign}>
        {c && <input type="hidden" name="id" value={c.id} />}

        <div className="card">
          <h2 style={h2}>Genel</h2>
          <div style={{ display: 'grid', gap: 12 }}>
            <Field label="Başlık" name="title" c={c} required maxLength={160} placeholder="Örn. PDRN Serum — Reels iş birliği" />
            <div style={lbl}>
              Gönderilecek ürünler
              <span style={{ fontWeight: 400, color: '#78716c' }}>Başvuru onaylanınca açılan Shopify siparişine bu ürünler bu adetlerle eklenir. İsterler bu ürünlere göre AI ile doldurulabilir.</span>
              {shopifyError ? (
                <div style={{ fontWeight: 400, fontSize: 13, color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '8px 10px' }}>
                  Shopify ürün listesi alınamadı: {shopifyError} Ürün seçimi şimdilik değiştirilemez; kayıtlı ürünler olduğu gibi kalır
                  {c?.products?.length ? `: ${c.products.map((p) => `${p.title}${p.qty > 1 ? ` ×${p.qty}` : ''}`).join(', ')}.` : '.'}
                  {c?.products?.length ? <input type="hidden" name="products_json" value={JSON.stringify(c.products)} disabled /> : null}
                </div>
              ) : (
                <CampaignProductPicker variants={variants} initial={c?.products || []} />
              )}
              <AiRequirementsFill />
            </div>
            <Field label="Kısa açıklama" name="summary" c={c} maxLength={400} hint="Proje listesinde başlığın altında görünür." />
            <div style={lbl}>
              Kapak görseli
              <CoverImageField initial={c?.cover_image || ''} />
            </div>
          </div>
        </div>

        <div className="card">
          <h2 style={h2}>İş birliği</h2>
          <div style={grid}>
            <label style={lbl}>
              Tür
              <select name="collab_type" defaultValue={c?.collab_type || 'barter'} style={inp}>
                <option value="barter">Ürün karşılığı</option>
                <option value="paid">Ücretli</option>
              </select>
            </label>
            <Field label="Ücret (TL)" name="fee_amount" c={c} inputMode="decimal" hint="Yalnız ücretli projede kullanılır." />
            <Field label="Gönderilen ürün değeri (TL)" name="product_value" c={c} inputMode="decimal" />
            <Field label="Kontenjan (kişi)" name="quota" c={c} inputMode="numeric" />
            <Field label="Son başvuru tarihi" name="apply_deadline" c={c} type="date" />
          </div>
        </div>

        <div className="card">
          <h2 style={h2}>İçerik</h2>
          <div style={{ ...lbl, marginBottom: 12 }}>
            Platform
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              {PLATFORMS.map(([v, l]) => (
                <label key={v} style={check}><input type="checkbox" name="platforms" value={v} defaultChecked={has('platforms', v)} />{l}</label>
              ))}
            </div>
          </div>
          <div style={{ ...lbl, marginBottom: 12 }}>
            İçerik tipi
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              {CONTENT_TYPES.map((v) => (
                <label key={v} style={check}><input type="checkbox" name="content_types" value={v} defaultChecked={has('content_types', v)} />{v}</label>
              ))}
            </div>
          </div>
          <div style={grid}>
            <Field label="Video süresi en az (sn)" name="video_seconds_min" c={c} inputMode="numeric" />
            <Field label="Video süresi en çok (sn)" name="video_seconds_max" c={c} inputMode="numeric" />
            <Field label="İçerik adedi" name="content_count" c={c} inputMode="numeric" />
            <Field label="Teslim süresi (gün)" name="delivery_days" c={c} inputMode="numeric" hint="Ürün ulaştıktan sonra." />
          </div>
        </div>

        <div className="card">
          <h2 style={h2}>Aranan profil</h2>
          <div style={grid}>
            <Field label="En az takipçi" name="min_followers" c={c} inputMode="numeric" />
            <Field label="Cilt tipi" name="skin_types" c={c} placeholder="Kuru, hassas…" />
            <Field label="Saç tipi" name="hair_types" c={c} />
            <Field label="Şehir" name="cities" c={c} placeholder="Boşsa tüm Türkiye" />
          </div>
        </div>

        <div className="card">
          <h2 style={h2}>Brief</h2>
          <div style={{ display: 'grid', gap: 12 }}>
            <Area label="Anlatılacak noktalar" name="brief" c={c} rows={6} />
            <Area label="Yapılacaklar" name="dos" c={c} />
            <Area label="Yapılmayacaklar" name="donts" c={c}
              placeholder="Örn. “eczacı formülü” gibi ifadeler kullanılmaz; “dermatolog onaylı”, “dermokozmetik” kullanılabilir." />
            <Field label="Etiket ve hashtag'ler" name="hashtags" c={c} placeholder={`${BRAND.handle} ${BRAND.handle.replace('@', '#')}`} />
          </div>
        </div>

        <div className="card">
          <h2 style={h2}>Senaryo şablonu (Hook / Hold / CTA)</h2>
          <ScriptTemplateField c={c} />
        </div>

        <div className="card">
          <h2 style={h2}>Karşılama mesajı</h2>
          <Area label="Başvuru onaylanınca yazışmaya otomatik düşen mesaj" name="welcome_message" c={c} rows={4}
            placeholder={'Merhaba {ad}, {proje} projesine hoş geldin! Ürünün 2-3 iş günü içinde kargoya verilecek. Çekimden önce brief ve senaryo şablonuna göz atmayı unutma; sorun olursa buradan yazabilirsin.'} />
          <p style={{ margin: '6px 0 0', fontSize: 12, color: '#78716c' }}>
            {'{ad}'} kişinin adıyla, {'{proje}'} proje adıyla değişir. Boş bırakırsan mesaj gitmez. Tek tek, toplu ya da teklif kabulüyle onaylanan her başvuruya bir kez gider; e-posta göndermez, portaldaki yazışmada ve bildirimlerde görünür.
          </p>
        </div>

        <div className="card">
          <h2 style={h2}>Kullanım hakkı</h2>
          <div style={{ display: 'grid', gap: 8 }}>
            <label style={check}><input type="checkbox" name="usage_ads" defaultChecked={!!c?.usage_ads} />İçerik reklamlarda kullanılabilir</label>
            <label style={check}><input type="checkbox" name="wants_spark_code" defaultChecked={!!c?.wants_spark_code} />TikTok Spark kodu istenir</label>
            <label style={check}><input type="checkbox" name="wants_ig_partnership" defaultChecked={!!c?.wants_ig_partnership} />Instagram ortaklık reklamı izni istenir</label>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <SaveButton style={{ padding: '10px 22px', borderRadius: 8, border: '1px solid #1c1917', background: '#1c1917', color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
            {isNew ? 'Taslak olarak kaydet' : 'Kaydet'}
          </SaveButton>
          <Link href="/influencer/projeler" style={{ fontSize: 13.5, color: '#57534e' }}>Vazgeç</Link>
        </div>
      </form>
    </>
  );
}
