-- Coklu alim analizi: gruplama BASLIK yerine hb_sku ile.
-- HATA: HB listeleme basligi zamanla degistigi icin AYNI urun birden fazla satira bolunuyordu
-- (or. HBCV00002WPFBU: "Mineaderm Yagli Saclar..." 53 + "Mineaderm Sampuani" 27 + digeri 4
--  = aslinda tek urun, 84 siparis). Ayrica "Mineaderm Sampuani" gibi belirsiz adlar gorunuyordu.
-- DUZELTME: hb_sku (kararli kimlik) ile grupla; gosterilecek ad = o SKU'nun en aciklayici
-- (en uzun) siparis basligi. Cikti sutunlarina hb_sku eklendi. (2026-08-02)
drop function if exists public.product_multibuy();

create or replace function public.product_multibuy()
returns table(urun text, hb_sku text, siparis integer, coklu integer,
              coklu_oran numeric, ort_adet numeric, max_adet integer, toplam_adet integer)
language sql stable as $function$
  select
    coalesce(
      (array_agg(nullif(title,'') order by length(title) desc nulls last))[1],
      i.hb_sku, '—'
    ) as urun,
    i.hb_sku,
    count(*)::int,
    count(*) filter (where quantity >= 2)::int,
    round(count(*) filter (where quantity >= 2)::numeric / count(*) * 100, 0),
    round(avg(quantity)::numeric, 2),
    max(quantity)::int,
    sum(quantity)::int
  from public.hb_order_items i
  where quantity is not null
  group by i.hb_sku
  having count(*) >= 3
  order by 5 desc, 3 desc;
$function$;
