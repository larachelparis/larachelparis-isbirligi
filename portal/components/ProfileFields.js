import { BRAND } from '../lib/brand';
// Kayıt ve profil formlarının ortak alanları. mineaderm.com iş birliği talep formuyla aynı bilgiler.
// me yoksa boş form. Seçenek metinleri paneldeki mevcut kayıtlarla aynı tutulur (virgülle birleşir).

const CONTENT = ['Instagram Reels', 'Instagram Post', 'Instagram Story', 'TikTok Post', 'Youtube Video', 'Youtube Shorts', 'Platformlarda Canlı Yayın'];
const SKIN = ['Kuru Cilt', 'Karma Cilt', 'Normal Cilt', 'Yağlı Cilt', 'Atopik Cilt', 'Akneye Eğilimli', 'Lekeli Cilt', 'Yaşlanma Belirtileri'];
const HAIR = ['Kuru Saç', 'Yağlı Saç', 'Normal Saç', 'Kepekli Saç', 'Dökülen Saç', 'Kıvırcık Saç', 'Yıpranmış Saç', 'Boyalı Saç'];
const COLLAB = [
  ['Barter (Ürün karşılığında içerik üretimi)', 'Barter (ürün karşılığında içerik üretimi)'],
  ['Ücretli (Ücret Karşılığı içerik üretimi) (İşletmeler veya istisna belgesi olan kişiler bu seçeneği seçebilir)',
    'Ücretli (ücret karşılığı içerik üretimi) — işletmeler veya istisna belgesi olan kişiler seçebilir'],
];
const USAGE = ['Evet, İzin Veriyorum', 'Şartlı/Görüşmek İstiyorum', 'Hayır/Sadece ürünlere ilişkin kişisel deneyimlerimi sizinle paylaşırım'];
const ADS = ['Evet, İzin Veriyorum', 'Şartlı/Görüşmek İstiyorum', 'Hayır'];


function splitName(full) {
  const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return [parts[0] || '', ''];
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
}

const collabMatch = (cur, val) => (/^barter/i.test(val) ? /barter/i.test(cur) : /ücretli/i.test(cur));

function Choices({ label, name, options, value, type = 'checkbox', hint, match, stack }) {
  // Mevcut değer "A, B, C" biçiminde; seçenek metni içinde virgül olmadığı için içerme kontrolü yeterli.
  const cur = String(value || '');
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className={stack ? 'choices stack' : 'choices'}>
        {options.map((o) => {
          const [val, text] = Array.isArray(o) ? o : [o, o];
          // match: eski kayıtlardaki farklı yazımlar için gevşek eşleşme (ör. iş birliği şekli).
          const on = match ? match(cur, val) : type === 'radio' ? cur === val : cur.split(',').map((s) => s.trim()).includes(val);
          return (
            <label key={val} className="opt">
              <input type={type} name={name} value={val} defaultChecked={on} />
              <span>{text}</span>
            </label>
          );
        })}
      </div>
      {hint && <p className="hint">{hint}</p>}
    </fieldset>
  );
}

export default function ProfileFields({ me = {} }) {
  const [first, last] = splitName(me.full_name);
  const f = (name, label, props = {}, value = me[name]) => (
    <label className="field">
      <span>{label}</span>
      <input name={name} defaultValue={value ?? ''} {...props} />
    </label>
  );
  const affiliate = me.has_affiliate === true ? 'evet' : me.has_affiliate === false ? 'hayir' : '';

  return (
    <>
      <h2 className="form-section">Kişisel bilgiler</h2>
      <div className="grid2">
        {f('first_name', 'Ad', { required: true, autoComplete: 'given-name' }, first)}
        {f('last_name', 'Soyad', { required: true, autoComplete: 'family-name' }, last)}
      </div>
      <div className="grid2">
        {f('birthday', 'Doğum günü', { type: 'date', autoComplete: 'bday' })}
        {f('phone', 'Telefon', { type: 'tel', autoComplete: 'tel', placeholder: '05xx xxx xx xx' })}
      </div>
      <label className="field">
        <span>Adres</span>
        <textarea name="address" rows={3} defaultValue={me.address || ''} placeholder="Ürünün gönderilmesini istediğin açık adres" />
      </label>
      <div className="grid2">
        {f('city', 'İl')}
        {f('district', 'İlçe')}
      </div>

      <h2 className="form-section">Hesapların</h2>
      <div className="grid2">
        {f('ig_handle', 'Instagram', { placeholder: '@kullaniciadi' })}
        {f('ig_followers', 'Instagram takipçi sayın', { inputMode: 'numeric' })}
      </div>
      <div className="grid2">
        {f('tt_handle', 'TikTok', { placeholder: '@kullaniciadi' })}
        {f('tt_followers', 'TikTok takipçi sayın', { inputMode: 'numeric' })}
      </div>
      <div className="grid2">
        {f('yt_handle', 'YouTube kanalı')}
        {f('yt_followers', 'YouTube takipçi sayın', { inputMode: 'numeric' })}
      </div>

      <h2 className="form-section">İçerik ve tercihler</h2>
      <Choices label="Trendyol veya Hepsiburada affiliate (marka iş birliği) anlaşman var mı?" name="has_affiliate" type="radio"
        options={[['evet', 'Evet'], ['hayir', 'Hayır']]} value={affiliate} />
      <Choices label="Planladığın içerik türü" name="content_types" options={CONTENT} value={me.content_types} />
      {f('experience', 'Tahmini içerik paylaşım süren (gün olarak)', { inputMode: 'numeric', placeholder: 'Örn. 7' })}
      <Choices label="Cilt tipi" name="skin_types" options={SKIN} value={me.skin_types} hint="Sana uygun seçenekleri işaretle." />
      <Choices label="Saç tipi" name="hair_types" options={HAIR} value={me.hair_types} hint="Sana uygun seçenekleri işaretle." />
      {f('prev_brands', 'Daha önce iş birliği yaptığın kozmetik markaları', { placeholder: 'Marka isimlerini yaz' })}
      {f('wanted_products', 'Talep ettiğin ürün grupları', { placeholder: `${BRAND.site}’dan bakarak ürün adlarını ya da bağlantılarını yazabilirsin` })}
      <h2 className="form-section">İş birliği ve izinler</h2>
      <Choices label="İş birliği şekli" name="collab_model" stack options={COLLAB} value={me.collab_model} match={collabMatch}
        hint="Ücretli seçeneğini işaretlediysen talep ettiğin bütçeyi kısa açıklama bölümüne yaz." />
      <Choices label={`İçeriklerinin ${BRAND.name} tarafından web sitesi, sosyal medya ve pazaryeri sayfalarında kullanılmasına izin veriyor musun?`}
        name="usage_permission" type="radio" stack options={USAGE} value={me.usage_permission} />
      <Choices label={`İçeriklerinin ${BRAND.name} tarafından reklamlarda kullanılmasına izin veriyor musun?`}
        name="ads_permission" type="radio" stack options={ADS} value={me.ads_permission} />
    </>
  );
}
