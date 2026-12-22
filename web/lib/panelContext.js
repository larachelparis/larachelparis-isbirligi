const r = (n) => (n == null ? '?' : Math.round(Number(n)).toLocaleString('tr-TR'));

const STRATEGY = `ŞİRKET YOL HARİTASI (İşlem Maddeleri 05 Haz 2026 — tavsiyeleri bununla hizala/önceliklendir):
- Dandruff, Liposomal C Vitamini, Tea Tree için Hydraglow gibi Trendyol-yönlendirmeli kampanya + özel paket/influencer dağıtımı planlı.
- Reklamsız kendiliğinden satan ürünlere (Intensive Nourishing Emollient Cream, UV Care SPF50+) reklam başlatılacak.
- Trendyol A+ içerik açıklamaya: dikkat çekici yön + hammadde etkisi + kullanım + rakibe üstünlük.
- Web sadakat programı (Mineaderm Community): abone/yorum yapana puan+indirim+ücretsiz ürün. Sipariş içine tester + çapraz satış + yorum/abonelik kartı + indirim kodu.
- İşbirliği videoları ürün sayfalarına (UGC) + işbirliği talep formu→Google Sheets takibi. Sepete ekleyene remarketing (2. ürün %15, 1000₺ üstü hediye). Doktor görüşü içerikleri, WhatsApp Business, üretim/sürdürülebilirlik videoları.

KOZMETİK BEST PRACTICE 2026 (uzman kaynak — tavsiyelerde kullan):
- UGC + YORUM dönüşümün #1 sürücüsü (before/after en güçlü). mineaderm yorum sayısı rakiplerden çok düşük → yorum biriktirme acil öncelik.
- Mikro/nano influencer + UZUN VADELİ ilişki (3.6x ROI), makro değil. Eğitici içerik (içerik/hammadde bilimi) güven+etkileşim → mineaderm'in güçlü yanı, sürdür.
- Sosyal ticaret (TikTok Shop kozmetikte #1 kategori), topluluk/sadakat, sürdürülebilirlik+şeffaflık mesajı, kişiselleştirme (cilt quiz). Omnichannel ölç (kanal başına dönüşüm).`;

const MEVZUAT = `TÜRKİYE REKLAM MEVZUATI — Ticari Reklam ve Haksız Ticari Uygulamalar Yönetmeliği değişikliği (Resmi Gazete 01.07.2026, yürürlük 01.08.2026). Tüm reklam/pazarlama/indirim/içerik tavsiyelerinde bu kurallara UY; aykırı öneri VERME, öneri verirken uyar:
- İNFLUENCER: menfaat (kazanç, indirimli/bedava ürün, etkinliğe katılım) karşılığı paylaşımlarda "reklam" veya "tanıtım" ibaresi ZORUNLU (reklam olduğu açıkça anlaşılmalı). Tüm işbirliği/UGC içeriklerinde bunu şart koş.
- İNDİRİM REFERANS FİYATI: indirimde "eski fiyat" olarak indirim başlangıcından önceki SON 10 GÜNÜN EN DÜŞÜK fiyatı üzeri çizilebilir; şişirilmiş sahte eski fiyat YASAK. Koşullu satış (ör. 2 al indirim kap) da indirim reklamı kurallarına tabi. Çabuk bozulan üründe bir önceki fiyat esas.
- TÜKETİCİ YORUMLARI: satın alım doğrulanamayan mecradan yorum yayınlanamaz; sahte/teşvikli yorum yasak. Farklı başlık altındaki değerlendirmeler aynı alanda erişilebilir olmalı. (Yorum biriktirme önerirken GERÇEK, doğrulanmış yorumları hedefle.)
- AKADEMİK UNVAN: reklamda akademik unvan (Dr./Prof./Uzm. vb.) yanıltıcı/aldatıcı kullanılamaz.
- YAPAY ZEKÂ: insandan ayırt edilemeyen AI karakter kullanılıyorsa açıkça belirt; gerçek kişinin AI kopyasının ürünü "bizzat deneyimlemiş/tavsiye etmiş" gibi gösterilmesi YASAK.
- ÇEVRE BEYANI: "çevre dostu/doğal" gibi genel ifadeler açıklamasız kullanılamaz; yaşam döngüsü aşaması belirtilmeli; sertifika/onaylar akredite belgeyle ispatlanmalı (greenwashing yasak).
- TAKVİYE GIDA: normal beslenmenin yerine geçer izlenimi verilemez; sağlık beyanı sınırlarına dikkat.
- ŞİKAYET PLATFORMU: satıcının cevap süresi 72→48 saate düştü (bu sürede yanıtlanmazsa yorum otomatik yayınlanır) — şikayetlere 48 saat içinde yanıt öner.
- mineaderm özel: "eczacı formülü/geliştirdi/imzalı" gibi ispatsız/yanıltıcı iddia KULLANMA; "dermatolog tavsiyeli, dermokozmetik, klinik test edilmiş" gibi ispatlanabilir ifadeler kullan.`;

const BLOG_KURALLARI = `BLOG YAZIM KURALLARI (Kerem'in kalıcı talimatı — blog yazısı yazarken/önerirken/taslak hazırlarken UY):
- ÜRÜN LİNKLERİ: mineaderm ürünlerine MÜMKÜN OLAN HER YERDE doğal <a href> linki ver — sorun anlatılırken çözüm olarak, rutin adımlarında, örneklerde (hedef: yazı başına 3-6 farklı ürün). Yalnız GERÇEK ürün URL'leri kullan (mineaderm.com/products/...), asla URL uydurma; link metni ürün adı ya da doğal öbek olsun ("buraya tıklayın" deme).
- SADE DİL: teknik/tıbbi terimleri mümkün olduğunca AZ kullan. Kaçınılmaz terimi bir kez günlük karşılığıyla açıkla, devamında günlük karşılığını kullan (komedojenik→gözenek tıkayan, hiperpigmentasyon→leke). Hedef okur: evde cilt bakımı yapan kadınlar — dergi dili, ders kitabı değil.
- GEO (AI motorlarında alıntılanmak — ChatGPT/Perplexity/AI Overviews): her H2 bir soruya cevap gibi olsun ve altındaki ilk 1-2 cümle o soruyu tek başına net cevaplasın; kilit cümleler bağlamdan koparıldığında bile anlamlı olsun ("bu/o" ile başlama); adım/karşılaştırmalarda liste/tablo + somut sayı kullan; iddiayı kaynağa bağla (E-E-A-T). NOT: içeriğin AI yardımıyla yazılması indekslenmeyi/alıntılanmayı düşürmez — belirleyici olan netlik ve fayda; filigran gizleme çabasına GEREK YOK, önerme.`;

const TRENDYOL_KB = `TRENDYOL SATICI PANELİ BİLGİ TABANI (resmi akademi.trendyol.com — tavsiyeleri bu mekaniklere göre ver):
- SATICI PUANI ürün sıralamasını VE buybox sırasını doğrudan yükseltir; kategori-bazlı, her Salı hesaplanır. Renkler: ≥9.0 koyu yeşil, 8.5-9 yeşil, 8.0-8.5 açık yeşil, 7.0-8.0 turuncu(riskli), <7.0 kırmızı. 11 metrik: Müşteri (satıcı/ürün değerlendirme, şikayet oranı, SORU CEVAPLAMA SÜRESİ, iadeye dönüş süresi) + Operasyon (tedarik edememe, eksik/kusurlu iade, kargoya teslim süresi, zamanında teslim, ihtilaflı iade, ihlal puanı).
- KRİTİK BAĞLANTI: Müşteri sorularını 9 SAAT İÇİNDE (08:00-20:00 arası) yanıtlamak satıcı puanını yükseltir → sıralama+buybox yükselir → görünürlük artar. Yani açık soruları yanıtlamak = ucuz görünürlük kazancı. Hızlı kargo da buybox şansını artırır.
- GÖRÜNÜRLÜK SORUNUNUN ÇÖZÜMÜ (ilk50 dışı ürünler için): (1) Trendyol Ürün Reklamı "Sponsorlu" (listeleme+öneri+kişisel alanda öne çıkar, akıllı algoritma doğru aramaya gösterir), (2) Komisyonlu Influencer Reklamı — SADECE SATIŞ OLUNCA komisyon ödenir, ürün gönderimi GEREKMEZ, influencer link/ekran görüntüsü paylaşır (performans-bazlı, peşin maliyet yok; bizim manuel influencer havuzuna ek/ucuz kanal). İkisi de "talep var ama görünmüyoruz" ürünler için en hızlı kaldıraç.
- DÖNÜŞÜM/GÖRÜNTÜLENME verisi: Trendyol panelinde "Rapor > Favori & Görüntülenme" raporunda VAR (toplam/satıcı görüntülenme, sepete eklenme, brüt sipariş, SATIŞA DÖNÜŞ ORANI, brüt+aktif favori; Excel indirilebilir). API'de yok → bu rapor Excel'i panele yüklenirse ürün bazlı dönüşüm/görüntülenme analizi yapılabilir.
- İNDİRİM UYGULANMA SIRASI (net fiyatı/marjı etkiler): 0 Fiyat değişimi → 1 Net indirim (alt limitsiz) → 2 Koşullu indirim & Kampanya → 2.5 Plus özel → 3 Birlikte Al → 5 İndirim kodu → 6 Kupon. Aynı sırada en yüksek indirim geçerli. AOV yükseltmek için "Birlikte Al" + adet koşullu indirim Trendyol-yerel araçlar.
- BUYBOX'I ETKİLEYEN 6 METRİK: (1) fiyat (EN önemli), (2) satıcı puanı, (3) hızlı teslimat, (4) kargo bedava, (5) ürün üzerindeki kampanyalar (indirim DERİNLİĞİ önemli), (6) operasyon statüsü (TURUNCU→en alta düşer, KIRMIZI→buybox'a HİÇ dahil edilmez). Fiyat tek başına değil; satıcı puanı+kargo+kampanya birlikte.
- KRİTİK — RESELLER ENGELLEME: mineaderm MARKA SAHİBİ üretici. Buybox'ı çalan/ucuza satan yetkisiz satıcıları "Marka İhlal Bildirimi" ile kapattırabilir: Satıcı Paneli > Ürün > Belge ve Tescil İşlemleri > İhlal Bildirimleri > "Satıcı Bazlı Marka İhlal Bildirimi". Bildirilen satıcının ürünü belge sağlayana kadar satışa KAPATILIR. Buybox kaybı/reseller sorununda EN ETKİLİ çözüm — fiyat kırmaktan önce bunu öner.
- KÂRLILIĞI KORUYARAK SATIŞ (kendi marjını yakmadan): (a) Trendyol KARŞILAMALI kampanya/kupona katıl — indirim maliyetinin bir kısmını Trendyol karşılar, kendi indirim yükün azalır; (b) haftalık komisyon tarifelerini takip et, düşük komisyonlu fiyat aralığında konumlan; (c) sepet büyüt: koşullu indirim (4 al 3 öde, 2 adet üzeri %15) + Birlikte Al (≤500₺ tamamlayıcı fırsat ürünü çapraz sat) → sipariş başına ciro↑, kargo/ürün maliyeti↓.
- GÖRÜNÜRLÜK 8 FAKTÖR (resmi): favorilenme, avantajlı fiyat etiketi, yorum/puan, içerik doluluğu (öznitelik), doğru marka/kategori, kısa dönem satış velocity, tıklanma/görüntülenme, kategori/marka performansı.
- TRENDYOL REKLAMI CPC (tıklama başına): algoritma ROAS'a göre bütçeyi iyi ürüne kaydırır, kötüden çeker; günlük bütçe tavandır, bitince durur. EN ÖNEMLİ KURAL: reklam verilecek ürün BUYBOX KAZANAN + rekabetçi fiyatlı + satış potansiyeli yüksek olmalı. Buybox KAYBEDİLEN ürüne reklam verme — tıklama parası ödersin ama satışı buybox'taki rakip alır (para yakma). Sadece "Uygun" durumdaki ürünler reklam alabilir (+18 ve zaten reklamı olan ürün hariç).
- FLAŞ ÜRÜNLER (09:00-00:00, 3 saatlik dilim, algoritma seçer): yüksek favorili ama düşük satışlı ürünleri kısa süreli indirimle dönüştürmek için ideal. Promosyon & Fiyat > Flaş Ürünler.
- AVANTAJLI ÜRÜN ETİKETİ (Avantajlı/Çok/Süper): algoritmanın haftalık belirlediği fiyat aralığına inince ürün etiket kazanır → görüntülenme VE dönüşüm artar. Görünmez ürünlerde ucuz görünürlük kaldıracı. Promosyon & Fiyat > Avantajlı Ürün Etiketleri.
- ÜRÜN KALİTE PERFORMANSI (RİSK): yüksek tedarik edememe / kusurlu-eksik iade / şikayet / düşük ürün puanı olan ürün OTOMATİK geçici satışa kapatılır (1. sefer 7 gün, 2. 14 gün, 3.+ 30 gün). Yüksek iade oranlı ürünlerimiz bu riskte — iade sebebini çöz, yoksa ürün kapanır = ciro kaybı.
- TRENDYOL'UN EN'LERİ RAPORU (Rapor menüsü): kategoride en çok satan/ciro/favori/değerlendirilen/görüntülenen ilk 50 ürün + buybox kazanan fiyat + bizim kategori sıramız (son 7 gün net ciro). Rakip/trend istihbaratı + hangi ürünü gama eklemeli sinyali.`;

export async function buildContext(supabase) {
  const [ga, shop, prods, ads, camps, seo, gsc, social, ai, cust, posts, ret, tyc, bbx, inf, allp, qna, opp, sm, promo, negrev, ssw] = await Promise.all([
    supabase.from('ga_channels').select('channel,sessions,purchases,revenue').order('rank', { ascending: true }).limit(8),
    supabase.from('shopify_summary').select('*').eq('period', 'yil').single(),
    supabase.from('products').select('title,sales_revenue_365d,sale_price,visibility_score,ty_commission_rate,ty_return_rate,cogs,cargo_cost').order('sales_revenue_365d', { ascending: false, nullsFirst: false }).limit(8),
    supabase.from('ad_accounts').select('platform,spend_30d,roas_30d,conversions_30d').eq('period', '30d'),
    supabase.from('ad_campaigns').select('platform,name,spend,roas,status').eq('period', '30d').order('spend', { ascending: false }).limit(6),
    supabase.from('seo_overview').select('*').single(),
    supabase.from('gsc_overview').select('*').single(),
    supabase.from('social_accounts').select('platform,followers,last_post_date').order('rank', { ascending: true }),
    supabase.from('action_items').select('section,title,severity').eq('done', false).order('rank', { ascending: true }),
    supabase.from('customers').select('*', { count: 'exact', head: true }),
    supabase.from('social_posts').select('platform,title,views,likes').order('views', { ascending: false }).limit(5),
    supabase.from('products').select('title,ty_return_rate,ty_returns_90d,ty_top_complaints').gte('ty_return_rate', 5).order('ty_return_rate', { ascending: false }).limit(6),
    supabase.from('trendyol_competitors').select('query,brand,is_own,rank,order_count,price').order('rank', { ascending: true }).limit(300),
    supabase.from('products').select('title,sale_price,ty_buybox_price,ty_buybox_order').eq('ty_multiseller', true).order('ty_buybox_order', { ascending: false }).limit(40),
    supabase.from('influencers').select('full_name,ig_handle,ig_followers,tt_followers,skin_types,hair_types,collab_model,engagement_rate,worked,sent_products,paid_amount').order('ig_followers', { ascending: false, nullsFirst: false }).limit(60),
    supabase.from('products').select('title,sales_revenue_365d,sales_units_365d,sales_units_30d,ty_typo_count,ty_commission_rate,ty_actual_commission_rate,ty_favorite_count,ty_views,ty_add_to_cart,ty_gross_orders,ty_conversion_rate,ty_avg_rating,ty_review_count').limit(200),
    supabase.from('questions').select('question_text,status').order('asked_at', { ascending: false }).limit(40),
    supabase.from('trendyol_opportunity').select('query,search_volume,own_rank,net_margin,our_price,rival_median,price_position,opp_label,score, products(title)').order('score', { ascending: false }).limit(30),
    supabase.from('seller_metrics').select('grup,metric,target,perf_3m,score,trend').order('score', { ascending: true }),
    supabase.from('promotions').select('kind,name,status,gross_revenue,discount_amount,spend,roas,avg_basket,avg_qty,conversion_rate').gt('gross_revenue', 0).order('gross_revenue', { ascending: false }).limit(20),
    supabase.from('reviews').select('rating,body,product_title').eq('source', 'trendyol').lte('rating', 2).not('body', 'is', null).limit(40),
    supabase.from('seller_score_weekly').select('week,score').order('week', { ascending: false }).limit(8),
  ]);

  const L = [];
  if (ga.data?.length) L.push('KANAL GELİRİ (GA4, 1 yıl): ' + ga.data.map((c) => `${c.channel} ${r(c.revenue)}₺/${c.purchases} satış`).join('; '));
  if (shop.data) L.push(`WEB SATIŞ (Shopify Online Store, 1 yıl, Trendyol hariç): ${shop.data.orders} sipariş, ${r(shop.data.total)}₺`);
  if (prods.data?.length) L.push('EN ÇOK SATAN ÜRÜNLER (Trendyol 1y): ' + prods.data.map((p) => {
    const km = p.ty_commission_rate != null ? `, komisyon %${p.ty_commission_rate}` : '';
    const ia = p.ty_return_rate != null ? `, iade %${p.ty_return_rate}` : '';
    const net = (p.cogs != null && p.sale_price && p.ty_commission_rate != null) ? `, net marj %${Math.round((Number(p.sale_price) * (1 - p.ty_commission_rate / 100) - Number(p.cogs) - Number(p.cargo_cost || 0)) / Number(p.sale_price) * 100)}` : '';
    return `${p.title?.split('/')[0]?.trim()?.slice(0, 40)} (1y ${r(p.sales_revenue_365d)}₺, fiyat ${r(p.sale_price)}₺, skor ${p.visibility_score}${km}${ia}${net})`;
  }).join('; '));
  if (ret?.data?.length) L.push('YÜKSEK İADE ORANLI ÜRÜNLER (90g, ≥%5): ' + ret.data.map((p) => `${p.title?.split('/')[0]?.trim()?.slice(0, 35)} %${p.ty_return_rate} (${p.ty_returns_90d} iade; sebep: ${p.ty_top_complaints || '-'})`).join('; '));
  if (ads.data?.length) L.push('REKLAM (30g): ' + ads.data.map((a) => `${a.platform} ${r(a.spend_30d)}₺ harcama ${Number(a.roas_30d).toFixed(2)}x ROAS`).join('; '));
  if (camps.data?.length) L.push('REKLAM KAMPANYALARI: ' + camps.data.map((c) => `${c.platform} "${c.name}" ${r(c.spend)}₺/${Number(c.roas).toFixed(2)}x (${c.status})`).join('; '));
  // (seo_overview = Haziran 2026 Ubersuggest anlık görüntüsü, güncellenmiyor — AI'a bayat veri verme. SEO için GSC satırı yeterli.)
  if (gsc.data) L.push(`SEARCH CONSOLE (1y): ${r(gsc.data.clicks)} tıklama, ort. pozisyon ${gsc.data.position}, markalı tıklama oranı ~%${gsc.data.clicks ? Math.round(gsc.data.branded_clicks / gsc.data.clicks * 100) : '?'}`);
  if (social.data?.length) L.push('SOSYAL MEDYA: ' + social.data.filter((s) => s.followers).map((s) => `${s.platform} ${s.followers} (son paylaşım ${s.last_post_date || '-'})`).join('; '));
  if (posts.data?.length) L.push('EN ÇOK İZLENEN İÇERİK: ' + posts.data.map((p) => `${p.platform} "${p.title?.slice(0, 35)}" ${r(p.views)} görüntülenme`).join('; '));
  if (typeof cust.count === 'number') L.push(`MÜŞTERİ: ${cust.count} tekrar eden (3+ sipariş) müşteri`);
  if (ai.data?.length) L.push('AÇIK ÖNCELİKLİ İŞLER: ' + ai.data.map((a) => `[${a.severity}] ${a.section}: ${a.title}`).join('; '));
  if (tyc?.data?.length) {
    const byQ = {};
    for (const x of tyc.data) { (byQ[x.query] ||= []).push(x); }
    const lines = Object.entries(byQ).slice(0, 10).map(([q, rows]) => {
      const ownR = rows.find((x) => x.is_own); const lider = rows[0];
      return `"${q}": ${ownR ? `mineaderm ${ownR.rank}. sırada` : 'mineaderm ilk20 DIŞINDA'}; lider ${lider?.brand} ${lider?.price}₺ (${lider?.order_count || '?'} sipariş)`;
    });
    L.push('TRENDYOL ARAMA RAKİP SIRALAMASI (gerçek): ' + lines.join(' | '));
  }
  if (bbx?.data?.length) {
    const lost = bbx.data.filter((p) => p.ty_buybox_order && p.ty_buybox_order !== 1);
    L.push(`TRENDYOL BUYBOX: ${bbx.data.length} ürünü başka satıcılar da satıyor (reseller). Buybox KAYBEDİLEN ${lost.length} ürün (satışı rakip alıyor): ` +
      lost.slice(0, 8).map((p) => `${p.title?.split('/')[0]?.trim()?.slice(0, 30)} (bizim ${r(p.sale_price)}₺ vs buybox ${r(p.ty_buybox_price)}₺, sıra ${p.ty_buybox_order})`).join('; '));
  }
  if (inf?.data?.length) {
    const cnt = (re) => inf.data.filter((x) => re.test(`${x.skin_types || ''} ${x.hair_types || ''}`)).length;
    const top = inf.data.filter((x) => x.ig_followers).slice(0, 6).map((x) => `${x.full_name} (@${x.ig_handle || '?'}, ${r(x.ig_followers)}${x.engagement_rate != null ? `, etkileşim %${Number(x.engagement_rate).toFixed(1)}` : ''})`);
    const barter = inf.data.filter((x) => /barter/i.test(x.collab_model || '')).length;
    const workedN = inf.data.filter((x) => x.worked).length;
    const totalPaid = inf.data.reduce((s, x) => s + Number(x.paid_amount || 0), 0);
    const workedList = inf.data.filter((x) => x.worked).slice(0, 8).map((x) => `${x.full_name}${x.sent_products ? ` (gönderilen: ${x.sent_products})` : ''}${x.paid_amount ? ` ${r(x.paid_amount)}₺` : ' barter'}`);
    const highEng = inf.data.filter((x) => Number(x.engagement_rate) >= 5).slice(0, 5).map((x) => `${x.full_name} (%${Number(x.engagement_rate).toFixed(1)}, ${r(x.ig_followers)})`);
    L.push(`İNFLUENCER HAVUZU (web formu başvurusu): ${inf.data.length} kişi, ${workedN} tanesiyle çalışıldı. Cilt/saç dağılımı — akne/yağlı ${cnt(/akne|yağlı/i)}, kuru ${cnt(/kuru/i)}, leke ${cnt(/leke/i)}, boyalı/yıpranmış saç ${cnt(/boyalı|yıpran/i)}. ${barter} kişi barter (ürün karşılığı) kabul. En çok takipçili: ${top.join('; ')}.${highEng.length ? ` Yüksek etkileşimli (≥%5, gerçek değer): ${highEng.join('; ')}.` : ''} Tavsiye sorulursa: takipçiden çok ETKİLEŞİM oranına bak (mikro+yüksek etkileşim > makro+düşük), ürün grubuna uygun cilt/saç tipli + barter öncelikli öner.${workedList.length ? ` ÇALIŞILANLAR: ${workedList.join('; ')}. Toplam ödenen ücret ${r(totalPaid)}₺ (geri kalanlar barter/ürün).` : ''}`);
  }
  if (allp?.data?.length) {
    const ap = allp.data;
    const tyRev = ap.reduce((s, p) => s + Number(p.sales_revenue_365d || 0), 0);
    const tyUnits = ap.reduce((s, p) => s + Number(p.sales_units_365d || 0), 0);
    const tyAov = tyUnits ? Math.round(tyRev / tyUnits) : null;
    const webAov = shop.data?.orders ? Math.round(Number(shop.data.total) / shop.data.orders) : null;
    L.push(`SEPET ORTALAMASI (AOV): Trendyol ~${r(tyAov)}₺/birim (1y ${r(tyUnits)} adet)${webAov ? `; Web (Shopify) ~${r(webAov)}₺/sipariş` : ''}. AOV'yi yukarı çekmek için: paket/set, "X₺ üzeri kargo bedava", 2. ürüne indirim, çapraz satış. (Not: Trendyol API ürün bazlı CTR/dönüşüm oranı/gösterim vermiyor — bu metrikler yalnız Trendyol satıcı panelinde; AOV ve dönüşen satış buradan hesaplanıyor.)`);
    const typoN = ap.filter((p) => p.ty_typo_count > 0).length;
    const typoSum = ap.reduce((s, p) => s + Number(p.ty_typo_count || 0), 0);
    if (typoN) L.push(`İÇERİK KALİTESİ: ${typoN} üründe toplam ${typoSum} yazım/imla hatası tespit edildi (açıklama/başlık). Ürün sayfasından Trendyol'a düzeltme uygulanabilir.`);
    const over = ap.filter((p) => p.ty_actual_commission_rate != null && p.ty_commission_rate != null && Number(p.ty_actual_commission_rate) - Number(p.ty_commission_rate) >= 1);
    if (over.length) L.push(`KOMİSYON FAZLASI: ${over.length} üründe Trendyol'un kestiği gerçek komisyon, beklenen kategori oranından ≥1 puan yüksek — itiraz/kontrol gerek.`);
    const favs = ap.filter((p) => p.ty_favorite_count != null).sort((a, b) => b.ty_favorite_count - a.ty_favorite_count);
    if (favs.length) {
      const top = favs.slice(0, 6).map((p) => `${p.title?.split('/')[0]?.trim()?.slice(0, 28)} ${r(p.ty_favorite_count)} favori`);
      const waiting = favs.filter((p) => p.ty_favorite_count >= 2000 && Number(p.sales_units_30d || 0) < 30).slice(0, 5).map((p) => `${p.title?.split('/')[0]?.trim()?.slice(0, 26)} (${r(p.ty_favorite_count)} favori ama 30g ${p.sales_units_30d || 0} satış)`);
      L.push(`TRENDYOL FAVORİ (istek listesi — talep/ilgi sinyali): en çok favorilenen — ${top.join('; ')}.${waiting.length ? ` YÜKSEK FAVORİ AMA DÜŞÜK SATIŞ (müşteri ilgileniyor ama almıyor → indirim/kampanya/fiyat veya stok tetikleyebilir): ${waiting.join('; ')}.` : ''} Favori = satın almadan önceki ilgi; indirim/flash kampanya bildirimi bu kitleyi dönüştürür.`);
    }
    const viewed = ap.filter((p) => p.ty_views != null);
    if (viewed.length) {
      const lowConv = viewed.filter((p) => p.ty_views >= 500 && p.ty_conversion_rate != null && p.ty_conversion_rate < 1.5).sort((a, b) => b.ty_views - a.ty_views).slice(0, 6)
        .map((p) => `${p.title?.split('/')[0]?.trim()?.slice(0, 26)} (${r(p.ty_views)} görüntülenme, dönüşüm %${Number(p.ty_conversion_rate).toFixed(1)})`);
      L.push(`TRENDYOL GÖRÜNTÜLENME/DÖNÜŞÜM (panel Favori&Görüntülenme raporundan, ${viewed.length} ürün): ÇOK GÖRÜNTÜLENİP AZ SATAN (dönüşüm<%1.5 = trafik var ama satışa dönmüyor → fiyat/görsel/başlık/yorum/buybox sorunu): ${lowConv.join('; ') || 'yok'}. Çok sepete eklenip az sipariş = fiyat/kargo/buybox engeli.`);
    }
  }
  if (qna?.data?.length) {
    const bekle = qna.data.filter((q) => q.status === 'WAITING_FOR_ANSWER').length;
    const ornek = qna.data.slice(0, 6).map((q) => `"${(q.question_text || '').slice(0, 50)}"`).join('; ');
    L.push(`TRENDYOL MÜŞTERİ SORULARI (gerçek, ${qna.data.length} soru, ${bekle} yanıt bekliyor): ${ornek}. Sık sorulanlar ürün açıklaması/A+ içeriği ve FAQ için ipucu — tekrar eden soruları açıklamaya ekleyerek dönüşüm artırılabilir.`);
  }
  if (opp?.data?.length) {
    const invisible = opp.data.filter((o) => o.own_rank == null).length;
    const hidden = opp.data.filter((o) => (o.opp_label || '').startsWith('🔥')).slice(0, 6)
      .map((o) => `${(o.products?.title || o.query || '').split('/')[0].trim().slice(0, 28)} ("${o.query}", arama ${r(o.search_volume)}/ay, marj %${o.net_margin}, fiyat ${o.price_position})`);
    const overpriced = opp.data.filter((o) => o.own_rank == null && o.search_volume >= 3000 && (o.price_position || '').includes('pahalı')).slice(0, 5)
      .map((o) => `${(o.products?.title || o.query || '').split('/')[0].trim().slice(0, 26)} (arama ${r(o.search_volume)}, ${o.price_position}: bizim ${r(o.our_price)}₺ vs rakip ${r(o.rival_median)}₺)`);
    L.push(`TRENDYOL FIRSAT ANALİZİ (bilimsel skor — talep+görünürlük açığı+marj+fiyat): ${opp.data.length} üründen ${invisible}'i kendi aramasında ilk50 DIŞINDA (görünmüyoruz). 🔥 GİZLİ FIRSAT (talep+marj+rekabetçi fiyat ama görünmez → reklam/başlık/yorum ile öne çık): ${hidden.join('; ') || 'yok'}.${overpriced.length ? ` YÜKSEK TALEP AMA PAHALI (fiyat/paket gözden geçir): ${overpriced.join('; ')}.` : ''} Reklam/öne çıkarma tavsiyesinde bu listeyi kullan.`);
  }
  if (sm?.data?.length) {
    const weak = sm.data.filter((m) => m.score < 9.7).sort((a, b) => a.score - b.score)
      .map((m) => `${m.metric} ${m.score}/10 (3ay ${m.perf_3m}, hedef ${m.target}${m.trend < 0 ? `, düşüşte ${m.trend}` : ''})`);
    L.push(`SATICI PUANI (gerçek, panel — sıralama+buybox'ı etkiler): mineaderm GÜÇLÜ, metriklerin çoğu 9.5-10 (üstün başarılı/koyu yeşil). Yani aramada görünmeme sorunu PUAN kaynaklı DEĞİL — fiyat/reklam/buybox kaynaklı. İyileştirilecek en zayıf metrikler: ${weak.join('; ')}. Not: Eksik/Kusurlu/Yanlış İade (%0.12) yüksek-iade ürünlerle (örn yanlış ürün gönderimi) bağlantılı; soru cevaplamayı 30dk altına çekmek + şikayet oranını düşürmek puanı en çok yükseltir.`);
  }
  if (promo?.data?.length) {
    const fmt = (p) => `${p.kind === 'kampanya' ? 'Kampanya' : 'İndirim'} "${(p.name || '').slice(0, 38)}" — ${r(p.gross_revenue)}₺ ciro, getiri ${p.roas != null ? Number(p.roas).toFixed(1) + 'x' : '?'}, sepet ${r(p.avg_basket)}₺/${p.avg_qty != null ? Number(p.avg_qty).toFixed(1) : '?'} adet, dönüşüm %${p.conversion_rate != null ? Number(p.conversion_rate).toFixed(1) : '?'}${p.discount_amount ? `, ${r(p.discount_amount)}₺ indirim verildi` : ''}`;
    const best = [...promo.data].filter((p) => p.roas != null).sort((a, b) => b.roas - a.roas).slice(0, 4).map(fmt);
    const deep = promo.data.filter((p) => p.roas != null && p.roas < 3).map(fmt);
    L.push(`KAMPANYA & İNDİRİM PERFORMANSI (Trendyol panel raporu — getiri=harcama getirisi/ROAS): EN VERİMLİ: ${best.join(' | ')}.${deep.length ? ` MARJI YİYEN (getiri<3x, derin indirim): ${deep.join(' | ')}.` : ''} ÇIKARIM: düşük indirimli KOŞULLU promosyonlar (2. ürüne %X, X al Y öde, ekstra %X) hem yüksek getiri hem sepet büyütür; derin tekil indirim (%40 gibi) marjı yer. Trendyol KARŞILAMALI kampanyalar getiriyi yükseltir (indirim maliyetini Trendyol paylaşır). Yeni promosyon önerirken bu gerçek getirilere bak.`);
  }
  if (negrev?.data?.length || (allp?.data || []).some((p) => p.ty_review_count)) {
    const rated = (allp?.data || []).filter((p) => p.ty_review_count >= 5 && p.ty_avg_rating != null);
    const low = rated.filter((p) => Number(p.ty_avg_rating) < 4).sort((a, b) => a.ty_avg_rating - b.ty_avg_rating).slice(0, 6)
      .map((p) => `${p.title?.split('/')[0]?.trim()?.slice(0, 28)} (${Number(p.ty_avg_rating).toFixed(1)}★, ${p.ty_review_count} yorum)`);
    const themes = (negrev?.data || []).slice(0, 12).map((r) => `"${(r.body || '').replace(/\s+/g, ' ').slice(0, 70)}"`);
    L.push(`TRENDYOL ÜRÜN YORUMLARI (panel raporu, gerçek): ${low.length ? `DÜŞÜK PUANLI ürünler (<4★): ${low.join('; ')}.` : ''} OLUMSUZ YORUM TEMALARI (içerik/paketleme/konumlandırma düzeltme sinyali): ${themes.join(' | ')}. Bu temaları ürün açıklaması/A+ içeriği iyileştirmede kullan (örn "silgi gibi topaklanıyor/beyazlık bırakır" → kullanım/dozaj anlat; "kuru cilt için demiş ama yağlı hissi" → cilt tipi konumlandırmasını düzelt; "kutuya koymadan göndermiş/dökülmüş" → paketleme/operasyon sorunu, satıcı puanını da düşürür). Olumsuzu inkar etme, gerçek temaya göre içerik/operasyon düzelt.`);
  }
  if (ssw?.data?.length) {
    const t = ssw.data.map((w) => `${w.week?.slice(0, 5)}: ${w.score}`).slice(0, 5).join(' → ');
    L.push(`SATICI PUANI HAFTALIK TREND (10'luk): ${t} (güncelden eskiye). ~9.6 = üstün başarılı/koyu yeşil, güçlü ve istikrarlı.`);
  }
  L.push(STRATEGY);
  L.push(TRENDYOL_KB);
  L.push(MEVZUAT);
  L.push(BLOG_KURALLARI);
  return L.join('\n');
}
