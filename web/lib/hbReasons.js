// Hepsiburada listeleme pasiflik sebeplerini Türkçeleştirir.
// API bu alanı İngilizce kod olarak verir (ör. "StockIsLessThanOrEqualToZero");
// sync birden fazla sebebi ", " ile birleştirip tek metin olarak saklar.
//
// Sözlükte olmayan bir kod gelirse UYDURMA yapılmaz: PascalCase kod okunabilir
// biçime açılır (ör. "SomeNewReason" -> "Some New Reason"), böylece yeni kodlar
// da anlaşılır kalır ve orijinali ipucunda görünür.

const SOZLUK = {
  // Veride doğrulanmış kodlar
  StockIsLessThanOrEqualToZero: { tr: 'Stok bitti (sıfır veya altında)', ne: 'Stok gir; stok girilene kadar satışta görünmez.' },
  DuplicateProduct: { tr: 'Mükerrer ürün', ne: 'Aynı ürün başka bir listelemede daha var; birini kapat.' },
  ByMerchant: { tr: 'Satıcı kapattı', ne: 'Bu listelemeyi siz pasife aldınız — bilerek değilse yeniden aç.' },

  // Hepsiburada tarafında sık görülen diğer kodlar
  OutOfStock: { tr: 'Stok yok', ne: 'Stok gir.' },
  ByHepsiburada: { tr: 'Hepsiburada kapattı', ne: 'Platform kararı — satıcı panelindeki bildirimi kontrol et.' },
  PriceIsZero: { tr: 'Fiyat sıfır', ne: 'Geçerli bir satış fiyatı gir.' },
  InvalidPrice: { tr: 'Geçersiz fiyat', ne: 'Fiyatı kontrol et (kural dışı ya da eksik).' },
  ProductIsNotApproved: { tr: 'Ürün onaylanmadı', ne: 'Ürün içeriği onay bekliyor veya reddedilmiş.' },
  WaitingForApproval: { tr: 'Onay bekliyor', ne: 'Hepsiburada incelemesi sürüyor.' },
  MerchantIsPassive: { tr: 'Satıcı hesabı pasif', ne: 'Mağaza durumunu kontrol et.' },
  CategoryIsPassive: { tr: 'Kategori kapalı', ne: 'Kategori satışa kapatılmış.' },
  ImageIsMissing: { tr: 'Görsel eksik', ne: 'Ürün görseli yükle.' },
};

/** PascalCase kodu okunabilir hale getirir: "StockIsLessThan" -> "Stock Is Less Than" */
function okunabilir(kod) {
  return String(kod || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .trim();
}

/**
 * Ham sebep metnini Türkçe parçalara çevirir.
 * @returns {{tr: string, ne: string|null, kod: string, bilinen: boolean}[]}
 */
export function hbSebepler(ham) {
  const metin = (ham || '').toString().trim();
  if (!metin) return [];
  return metin
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((kod) => {
      const k = SOZLUK[kod];
      return k
        ? { tr: k.tr, ne: k.ne, kod, bilinen: true }
        : { tr: okunabilir(kod), ne: null, kod, bilinen: false };
    });
}

/** Tek satırlık Türkçe özet (tablo hücresi için). */
export function hbSebepMetin(ham) {
  const l = hbSebepler(ham);
  return l.length ? l.map((x) => x.tr).join(' · ') : 'Sebep belirtilmemiş';
}
