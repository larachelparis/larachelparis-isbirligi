import { createClient } from '../../../lib/supabase/server';
import AutoAdvice from '../../AutoAdvice';

export const dynamic = 'force-dynamic';

export default async function HBReklam() {
  const supabase = createClient();
  const { data: advice } = await supabase.from('hb_ad_advice').select('body,updated_at').limit(1).maybeSingle();
  return (
    <>
      <h1 className="h1">HB Reklam Tavsiyeleri</h1>
      <p className="sub" style={{ marginBottom: 16 }}>Hepsiburada satışların, komisyon sonrası net marjın, stok ve listing durumuna göre: hangi ürüne HepsiAd bütçesi ayırmalısın, hangisini önce düzeltmelisin, hangisinden kaçınmalısın. Açılışta otomatik güncellenir.</p>
      <AutoAdvice initialBody={advice?.body} initialUpdatedAt={advice?.updated_at} endpoint="/api/hepsiburada-ad-advice" title="📢 Hepsiburada reklam tavsiyeleri" />
      <p className="sub" style={{ marginTop: 4, fontSize: 11.5 }}>Hepsiburada reklam API'si olmadığından uygulamayı Hepsiburada Satıcı Paneli → HepsiAd'den yaparsın. Bu sayfa stratejiyi verir.</p>
    </>
  );
}
