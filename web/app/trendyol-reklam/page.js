import { createClient } from '../../lib/supabase/server';
import AutoAdvice from '../AutoAdvice';

export const dynamic = 'force-dynamic';

export default async function TrendyolReklam() {
  const supabase = createClient();
  const { data: advice } = await supabase.from('trendyol_ad_advice').select('body,updated_at').limit(1).maybeSingle();
  return (
    <>
      <h1 className="h1">Trendyol reklam tavsiyeleri</h1>
      <p className="sub" style={{ marginBottom: 16 }}>Mevcut ürünler, net marj, iade oranı, Trendyol arama sıralaması ve rakiplere + Trendyol reklam best practice'lerine (kozmetik odaklı) göre: hangi ürüne, ne bütçeyle, hangi kelimeyle reklam vermelisin. Açılışta otomatik güncellenir.</p>
      <AutoAdvice initialBody={advice?.body} initialUpdatedAt={advice?.updated_at} endpoint="/api/trendyol-ad-advice" title="📢 Trendyol reklam tavsiyeleri" />
      <p className="sub" style={{ marginTop: 4, fontSize: 11.5 }}>Trendyol reklam API'si olmadığından uygulamayı Trendyol Satıcı Paneli → Reklamlar'dan yaparsın. Bu sayfa stratejiyi verir.</p>
    </>
  );
}
