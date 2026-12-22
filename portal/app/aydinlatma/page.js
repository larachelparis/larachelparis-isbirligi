import Link from 'next/link';
import { BRAND } from '../../lib/brand';

export const metadata = { title: `Aydınlatma metni · ${BRAND.name} iş birliği` };

const GUNCELLEME = '21 Kasım 2026';
const h2 = { fontSize: 17, margin: '26px 0 8px' };
const ul = { margin: '6px 0 0', paddingLeft: 20, display: 'grid', gap: 6 };

export default function Aydinlatma() {
  return (
    <main className="wrap" style={{ lineHeight: 1.6 }}>
      <Link href="/giris" className="back">← Giriş</Link>
      <h1>Kişisel verilerin korunması aydınlatma metni</h1>
      <p className="small">Son güncelleme: {GUNCELLEME}</p>

      <p>
        Bu metin, {BRAND.name} iş birliği portalını ({BRAND.portalHost}) kullanan içerik üreticilerini,
        6698 sayılı Kişisel Verilerin Korunması Kanunu’nun (KVKK) 10. maddesi uyarınca bilgilendirmek için hazırlanmıştır.
      </p>

      <h2 style={h2}>1. Veri sorumlusu</h2>
      <p>
        {BRAND.legal.company}
        (“{BRAND.name}”)<br />
        Adres: {BRAND.legal.address}<br />
        E-posta: <a href={`mailto:${BRAND.email}`}>{BRAND.email}</a>
      </p>

      <h2 style={h2}>2. İşlediğimiz kişisel veriler</h2>
      <ul style={ul}>
        <li><b>Kimlik ve iletişim:</b> ad soyad, e-posta adresi, telefon numarası, şehir ve ilçe, ürün gönderimi için teslimat adresi.</li>
        <li><b>Sosyal medya bilgileri:</b> Instagram, TikTok ve YouTube kullanıcı adların; takipçi sayısı ve etkileşim oranı gibi hesap istatistiklerin; ürettiğin içerik türleri.</li>
        <li><b>Profil tercihleri:</b> ürün eşleştirmesi için kendi beyan ettiğin cilt ve saç tipi. Sağlık raporu, teşhis ya da tedavi bilgisi istemiyoruz; lütfen bu tür bilgileri paylaşma.</li>
        <li><b>Başvuru ve iş birliği kayıtları:</b> başvurduğun projeler, başvuru notların, başvuru ve teslimat durumu, kargo takip bilgisi.</li>
        <li><b>İçerikler:</b> iş birliği kapsamında ilettiğin video ve görseller ile bunlarda yer alan görüntün ve sesin, yayın bağlantıların.</li>
        <li><b>Ücretli iş birliklerinde:</b> kararlaştırılan ücret ve ödeme durumu. Banka ve fatura bilgilerin portalda tutulmaz; ödeme aşamasında ayrıca istenir.</li>
        <li><b>İşlem güvenliği:</b> hesap oluşturma ve giriş zamanları, IP adresi ve oturum kayıtları.</li>
      </ul>

      <h2 style={h2}>3. İşleme amaçları</h2>
      <ul style={ul}>
        <li>Portal hesabını oluşturmak, kimliğini doğrulamak ve giriş yapmanı sağlamak,</li>
        <li>Açık projeleri sana göstermek, başvurularını almak ve değerlendirmek,</li>
        <li>Ürün gönderimini ve kargo takibini yapmak,</li>
        <li>İş birliğinin koşullarını belirlemek, içerik teslimini ve onay sürecini yürütmek,</li>
        <li>Ücretli iş birliklerinde ödeme sürecini ve buna bağlı mali kayıtları yürütmek,</li>
        <li>Başvurun ve iş birliğinle ilgili seni bilgilendirmek,</li>
        <li>Portalın güvenliğini sağlamak, hukuki yükümlülüklerimizi yerine getirmek ve olası uyuşmazlıklarda haklarımızı korumak.</li>
      </ul>

      <h2 style={h2}>4. Hukuki sebepler ve toplama yöntemi</h2>
      <p>
        Verilerini; portaldaki kayıt, profil ve başvuru formları, bize gönderdiğin içerikler ve portalı kullanırken oluşan
        oturum kayıtları aracılığıyla, elektronik ortamda topluyoruz. Daha önce {BRAND.dat} iş birliği başvurusu yaptıysan,
        o başvuruda verdiğin bilgiler hesabınla eşleştirilir.
      </p>
      <p>İşleme, KVKK’nın 5. maddesindeki şu hukuki sebeplere dayanır:</p>
      <ul style={ul}>
        <li>Seninle bir sözleşmenin kurulması veya ifasıyla doğrudan ilgili olması (başvuru, ürün gönderimi, içerik teslimi, ödeme),</li>
        <li>Hukuki yükümlülüklerimizin yerine getirilmesi (mali ve ticari kayıtlar),</li>
        <li>Bir hakkın tesisi, kullanılması veya korunması,</li>
        <li>Temel hak ve özgürlüklerine zarar vermemek kaydıyla meşru menfaatlerimiz (portal güvenliği, uygun içerik üreticisinin seçilmesi).</li>
      </ul>
      <p>
        İçeriklerinin reklamlarda kullanılması gibi ek kullanım hakları, ilgili projenin koşullarında ayrıca belirtilir ve
        o projeye başvurmanla kararlaştırılır. Tanıtım amaçlı ticari ileti gönderimi için ayrıca onayın alınır.
      </p>

      <h2 style={h2}>5. Verilerin aktarılması</h2>
      <ul style={ul}>
        <li><b>Kargo firmaları:</b> ürün gönderimi için ad soyad, adres ve telefon bilgin.</li>
        <li><b>Altyapı ve barındırma hizmeti sağlayıcıları:</b> portalın çalışması için kullandığımız veri tabanı, barındırma ve e-posta gönderim hizmetleri. Bu sağlayıcıların sunucuları yurt dışında bulunabilir; bu durumda aktarım KVKK’nın 9. maddesindeki şartlara uygun olarak yapılır.</li>
        <li><b>Mali müşavir ve ödeme kuruluşları:</b> ücretli iş birliklerinde ödeme ve muhasebe kayıtları için gerekli bilgiler.</li>
        <li><b>Yetkili kamu kurumları:</b> mevzuatın zorunlu kıldığı hâllerde ve talep edilen ölçüde.</li>
      </ul>
      <p>Verilerini üçüncü kişilere satmıyor, pazarlama amacıyla paylaşmıyoruz.</p>

      <h2 style={h2}>6. Saklama süresi</h2>
      <p>
        Hesabın açık olduğu sürece verilerini saklarız. Hesabını kapatmamızı istediğinde profil bilgilerin silinir veya
        anonim hâle getirilir. Tamamlanmış iş birliklerine ait sözleşme, ödeme ve gönderim kayıtları, ilgili mevzuatta
        öngörülen zamanaşımı ve saklama süreleri boyunca (ticari ve mali kayıtlar için 10 yıl) tutulur.
      </p>

      <h2 style={h2}>7. Hakların</h2>
      <p>KVKK’nın 11. maddesi uyarınca şu haklara sahipsin:</p>
      <ul style={ul}>
        <li>Kişisel verilerinin işlenip işlenmediğini öğrenmek, işlenmişse buna ilişkin bilgi talep etmek,</li>
        <li>İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenmek,</li>
        <li>Yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilmek,</li>
        <li>Eksik veya yanlış işlenmişse düzeltilmesini istemek,</li>
        <li>Kanundaki şartlar çerçevesinde silinmesini veya yok edilmesini istemek,</li>
        <li>Düzeltme ve silme işlemlerinin, verilerin aktarıldığı üçüncü kişilere bildirilmesini istemek,</li>
        <li>İşlenen verilerin yalnızca otomatik sistemlerle analiz edilmesi sonucu aleyhine bir sonuç çıkmasına itiraz etmek,</li>
        <li>Kanuna aykırı işleme nedeniyle zarara uğraman hâlinde zararın giderilmesini talep etmek.</li>
      </ul>

      <h2 style={h2}>8. Başvuru</h2>
      <p>
        Taleplerini, kimliğini doğrulayan bilgilerle birlikte{' '}
        <a href={`mailto:${BRAND.email}`}>{BRAND.email}</a> adresine portala kayıtlı e-posta adresinden ya da
        yukarıdaki posta adresine yazılı olarak iletebilirsin. Başvurun en geç 30 gün içinde ücretsiz olarak
        sonuçlandırılır. Profil bilgilerinin çoğunu portaldaki “Profil” sayfasından kendin de güncelleyebilirsin.
      </p>
    </main>
  );
}
