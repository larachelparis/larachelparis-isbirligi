import { createClient } from '../../lib/supabase/server';

export const dynamic = 'force-dynamic';

const ST = {
  draft: ['Taslak', '#f5f5f4', '#78716c'],
  approved: ['Onaylandı', '#f0fdf4', '#16a34a'],
  sent: ['Gönderildi', '#eff6ff', '#2563eb'],
  rolled_back: ['Geri alındı', '#fffbeb', '#d97706'],
};

export default async function Oneriler() {
  const supabase = createClient();
  const { data: sugs } = await supabase
    .from('suggestions').select('*, products(id,title,category)').eq('type', 'title').order('created_at', { ascending: false });
  const list = sugs || [];

  return (
    <>
      <h1 className="h1">Başlık Değişiklik Önerileri</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        Tüm {list.length} ürün için Trendyol başlığı AI ile incelendi: yazım hataları düzeltildi, rakiplerin kullandığı uygun anahtar kelimeler (cilt tipi, etken madde, fayda, hacim) eklendi — alakasız kelime ve yasak iddia ("eczacı formülü" vb.) yok. Onayla/uygula <b>kapalı</b> (Trendyol'a yazma yok); değişiklikleri sen panelden uygularsın.
      </p>

      {list.length === 0 && <div className="card"><p className="sub">Henüz başlık önerisi yok. backend/sync_title_suggestions.py çalıştırınca üretilir.</p></div>}

      {list.map((s) => {
        const st = ST[s.status] || ST.draft;
        return (
          <div className="card" key={s.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <a href={`/urunler/${s.products?.id}`} className="title" style={{ color: '#2563eb' }}>{s.products?.title?.split('/')[0].trim().slice(0, 50) || 'Ürün'}</a>
              <span className="chip" style={{ background: st[1], color: st[2] }}>{st[0]}</span>
            </div>
            <p className="sub" style={{ margin: 0, color: '#a8a29e' }}>Mevcut başlık</p>
            <p style={{ margin: '2px 0 10px', fontSize: 13, color: '#a8a29e', textDecoration: 'line-through' }}>{s.current_value}</p>
            <p className="sub" style={{ margin: 0, color: '#16a34a' }}>Önerilen başlık</p>
            <p style={{ margin: '2px 0 8px', fontSize: 14.5, fontWeight: 600, whiteSpace: 'pre-wrap', color: '#1c1917' }}>{s.suggested_value}</p>
            {s.reason && <p style={{ margin: '0 0 12px', fontSize: 12.5, color: '#78716c' }}>💡 {s.reason}</p>}
            <div style={{ display: 'flex', gap: 8 }}>
              <button disabled style={{ padding: '6px 11px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fafaf9', color: '#a8a29e', fontSize: 12.5 }}>Düzenle</button>
              <button disabled title="Trendyol'a yazma kapalı — kanıtlanana kadar onaylı uygulama yok" style={{ padding: '6px 11px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fafaf9', color: '#a8a29e', fontSize: 12.5 }}>Onayla ve uygula (kapalı)</button>
            </div>
          </div>
        );
      })}
    </>
  );
}
