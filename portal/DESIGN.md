# Portal tasarım sistemi — Kolaj marka paneli yapısı, mineaderm kimliği

## Kaynak ve yakalama bağlamı

- Referans: `https://brand.kolaj.zone/dashboard`, `/briefs`, `/applications` (Kolaj marka paneli, mineaderm hesabıyla girişli).
- Yakalama: 3 Ara 2026, Kerem'in Chrome'u (Claude in Chrome), 1568×721 görüntü alanı, yalnız masaüstü.
  Sayfa girişli olduğu için Firecrawl ile çekilemedi; değerler DOM'dan `getComputedStyle` ile okundu.
- Ekran görüntüleri (repo dışında, üçüncü taraf arayüzü + hesap verisi içerir):
  `04-Projects/mineaderm/research/2026-12-03-kolaj-dashboard-ref.jpg`, `…-dashboard-ref-2.jpg`, `…-briefs-ref.jpg`.
- Mobil düzen, hover ve animasyon incelenmedi.

## Kolaj'dan alınan yapı (gözlenen)

| Desen | Kolaj'da gözlenen | Kanıt |
|---|---|---|
| Uygulama kabuğu | Sol sabit kenar menü 224px, beyaz `#fefefe`, iç boşluk 16px 12px; sayfa zemini `#f4f4f4` | computed style `aside`, `body` |
| Kenar menü öğesi | 13px / 600, 8px 12px, köşe 12px; aktif: mor metin `#4c2eb4` + açık mor zemin `#ede9fe`; pasif `#666` | `a` "Ana Sayfa", "Ürünlerim" |
| Menü üstü ana eylem | Tam genişlik dolgu düğme "+ Yeni Brief", 13px / 700, köşe 12px | `a` "Yeni Brief" |
| Grup başlığı | Büyük harf, aralıklı, küçük gri etiket ("ANALİZ & İÇERİK") | ekran görüntüsü |
| Alt kısım | Bakiye / Mesajlar (sayı rozeti) / Destek / Planlar; en altta avatar + ad + e-posta kartı | ekran görüntüsü |
| Üst çubuk | Beyaz, alt çizgi `#d4d4d4`, sayfa başlığı solda, bildirim zili + eylemler sağda | `header` |
| Karşılama kahramanı | `linear-gradient(115deg, #1a0b3e 0%, #4c2eb4 60%, #6b4fd4 100%)`, köşe 24px, 1488×408; büyük harf aralıklı selam ("İYİ AKŞAMLAR, MINEADERM"), h1 30px / 700 beyaz ("1106 başvuru seni bekliyor") | hero computed style |
| Kahraman sayaçları | 4 kutu; zemin beyaz %7, kenar beyaz %15, köşe 16px, iç 14px; ikon + sayı sağ üstte + başlık + "eylem →" | stat kartı computed style |
| Kahraman düğmeleri | Beyaz dolgu "+ Yeni Brief" ve şeffaf hap "Başvuruları Gör" (beyaz %8 zemin, %25 kenar, köşe 24px, 10px 16px) | `Başvuruları Gör` |
| Bilgi şeridi | Açık mor zeminli, kapatılabilir bant, sağda hap düğme | "Daha fazlasının kilidini aç" |
| İş akışı | Beyaz kart; "İŞ AKIŞI" üst etiketi; 7 adım yatay, ikon + ad + alt satır, kısa çizgilerle bağlı; işi olan adım renkli | "Brief → … → Tamamlandı" |
| Sonraki adımlar | h2 20px / 700 "Kurulumunu bitir", sağda büyük yüzde + ilerleme çubuğu + "3 / 7 adım"; 2 sütun adım kartı (beyaz, kenar 1px, köşe 24px, iç 16px, renkli ikon kutusu, süre, sağ ok); en altta yeşil "3 adım tamamlandı" satırı | adım kartı computed style |
| Liste sayfası | Hap filtre çipleri (sayaçlı), arama kutusu + tarih/sıralama açılırları, tablo satırları beyaz kart; durum rozetleri pastel | `/briefs` görüntüsü |

## mineaderm'e uyarlama (uygulama kararları)

Kolaj'ın **yapısı** alındı; renk, yazı tipi ve logo mineaderm'de kaldı. Kolaj'ın logosu, metni, moru ve "visby" yazı tipi kullanılmadı.

- Mor → lacivert/turkuaz. Kahraman: `linear-gradient(115deg, #061a30 0%, #0b2f54 55%, #1c6772 100%)` (önerilen; Kolaj açısıyla aynı).
- Aktif menü: lacivert metin + `#e3eff3` zemin. Rozetler: okunmamış mesaj yeşili korunur (sohbet WhatsApp düzeniyle aynı).
- Yazı: DM Sans (değişmedi). Köşeler: eski 3px yerine Kolaj'a yakın 10 / 16 / 24px ölçeği (önerilen, gözlenen değerlere yuvarlandı).
- Sayfa zemini `#f3f6f8`, kartlar beyaz + `#dde6ec` kenar, gölge yok (Kolaj'da da kartlar gölgesiz).
- Kırmızı `#e94048` yine yalnız son başvuru noktasında.

### Bilgi mimarisi

| Kolaj (marka) | Portal (influencer) |
|---|---|
| Ana Sayfa | `/` Ana sayfa: kahraman + 4 sayaç + iş akışı + profil tamamlama + yeni projeler |
| Brieflerim | `/projeler` Projeler (filtre çipleri + arama) |
| Başvurular / Kargolar / Devam Eden / Tamamlanan | `/basvurularim?durum=…` tek sayfa, aşama çipleri |
| Kurulumunu bitir | Profilini tamamla (eksik alanlar → `/profil`) |
| Mesajlar rozeti | Başvurularım rozeti (okunmamış) |
| Destek | `mailto:info@mineaderm.com` |

İş akışı adımları (başvuru durumu → adım): Başvuru (`applied`, `waitlist`) · Onay (`approved`) · Kargo (`shipped`) ·
Çekim (`delivered`) · İnceleme (`content_submitted`, `revision`) · Yayın (`content_approved`, `published`) · Tamamlandı (`completed`).

### Duyarlı davranış (önerilen, Kolaj'da gözlenmedi)

- ≥ 960px: sabit kenar menü.
- < 960px: kenar menü çekmece; üst çubukta menü düğmesi. Kahraman sayaçları 2 sütun, iş akışı yatay kaydırma.

## Açık kalanlar

- Kolaj'ın mobil görünümü, hover durumları ve animasyonları yakalanmadı.
- Kolaj'daki "Kolly" AI sorgu kutusu ve plan yükseltme şeridi alınmadı (portalda karşılığı yok).
