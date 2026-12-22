import { createClient } from '../../lib/supabase/server';
import MediaTable from './MediaTable';

export const dynamic = 'force-dynamic';

export default async function Medya() {
  const supabase = createClient();
  const { data: products } = await supabase.from('products').select('id,title').order('title', { ascending: true });
  const { data: columns } = await supabase.from('media_columns').select('*')
    .order('grp', { ascending: false }).order('sort_order', { ascending: true }).order('id', { ascending: true });
  const { data: counts } = await supabase.from('product_media_counts').select('product_id,column_id,count');
  const { data: pm } = await supabase.from('product_media').select('product_id,priority');

  const priBy = Object.fromEntries((pm || []).map((r) => [r.product_id, r.priority]));
  const countBy = {};
  for (const c of (counts || [])) { (countBy[c.product_id] ||= {})[c.column_id] = c.count; }
  const rows = (products || []).map((p) => ({ id: p.id, title: p.title, priority: priBy[p.id] ?? null, counts: countBy[p.id] || {} }));

  return (
    <>
      <h1 className="h1">Medya Hazırlık Takip</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        Her ürün için hazırlanan <b>video</b> (test bilgisi, reklam, UGC, uzman) ve <b>görsel</b> (A+ Content, Amazon, Shopify, Trendyol, Hepsiburada) sayıları.
        Sayı gir, otomatik kaydolur. <b style={{ color: '#b91c1c' }}>Kırmızı satır = hiç videosu yok.</b> Öncelik ver, ara, yeni sütun ekle.
      </p>
      <MediaTable rows={rows} columns={columns || []} />
    </>
  );
}
