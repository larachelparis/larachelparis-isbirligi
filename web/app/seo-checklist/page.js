import { createClient } from '../../lib/supabase/server';
import FixButton from './FixButton';

export const dynamic = 'force-dynamic';

const ST = {
  tamam: ['Tamam', '#16a34a', '#f0fdf4'],
  kismi: ['Kısmi', '#d97706', '#fffbeb'],
  eksik: ['Eksik', '#dc2626', '#fef2f2'],
  uygulanamaz: ['N/A', '#a8a29e', '#f5f5f4'],
  bilinmiyor: ['?', '#a8a29e', '#f5f5f4'],
};
const IMP = { 'Yüksek': '#dc2626', 'Orta': '#d97706', 'Düşük': '#78716c' };
const KAT_SIRA = ['ON-Page', 'Teknik', 'OFF-Page', 'İçerik', 'UX', 'E-E-A-T'];

export default async function SeoChecklist() {
  const supabase = createClient();
  const { data } = await supabase.from('seo_checklist').select('*').order('rank', { ascending: true });
  const items = data || [];
  const updatedAt = items.length ? items.map((i) => i.updated_at).sort().at(-1) : null;
  const when = updatedAt ? new Date(updatedAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) : null;

  const kats = KAT_SIRA.filter((k) => items.some((i) => i.category === k))
    .concat([...new Set(items.map((i) => i.category))].filter((k) => !KAT_SIRA.includes(k)));

  const say = (list, s) => list.filter((i) => i.status === s).length;
  const skor = (list) => {
    // yalnız değerlendirilebilen maddeler (kanıt toplanmamış 'bilinmiyor' paydaya girmez)
    const g = list.filter((i) => i.status !== 'uygulanamaz' && i.status !== 'bilinmiyor');
    if (!g.length) return 0;
    return Math.round(((say(g, 'tamam') + say(g, 'kismi') * 0.5) / g.length) * 100);
  };
  const genel = skor(items);

  return (
    <>
      <h1 className="h1">SEO Checklist · 136 madde</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        136 maddelik Shopify SEO kriterlerine göre mağazanın durumu — aylık otomatik denetlenir.
        {when ? ` Son denetim: ${when}.` : ''}
      </p>

      {items.length === 0 ? (
        <div className="card"><p className="sub">İlk denetim henüz çalışmadı — kısa süre içinde dolacak.</p></div>
      ) : (
        <>
          <div className="metrics">
            <div className="mc"><p className="l">Skor (değerlendirilen)</p><p className="v" style={{ color: genel >= 70 ? '#16a34a' : genel >= 50 ? '#d97706' : '#dc2626' }}>%{genel}</p></div>
            <div className="mc"><p className="l">Tamam</p><p className="v" style={{ color: '#16a34a' }}>{say(items, 'tamam')}</p></div>
            <div className="mc"><p className="l">Kısmi</p><p className="v" style={{ color: '#d97706' }}>{say(items, 'kismi')}</p></div>
            <div className="mc"><p className="l">Eksik</p><p className="v" style={{ color: '#dc2626' }}>{say(items, 'eksik')}</p></div>
          </div>

          {kats.map((kat) => {
            const list = items.filter((i) => i.category === kat);
            const s = skor(list);
            return (
              <div className="card" key={kat}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <h2 style={{ margin: 0 }}>{kat}</h2>
                  <div style={{ flex: 1, maxWidth: 220, height: 7, borderRadius: 4, background: '#f5f5f4' }}>
                    <div style={{ width: `${s}%`, height: 7, borderRadius: 4, background: s >= 70 ? '#16a34a' : s >= 50 ? '#d97706' : '#dc2626' }} />
                  </div>
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: '#57534e' }}>%{s} · {list.length} madde</span>
                </div>
                {list.filter((i) => i.status === 'eksik' || i.status === 'kismi')
                  .sort((a, b) => (a.impact === 'Yüksek' ? -1 : 1) - (b.impact === 'Yüksek' ? -1 : 1))
                  .map((i) => {
                    const st = ST[i.status] || ST.bilinmiyor;
                    return (
                      <div key={i.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '7px 0', borderBottom: '1px solid #f5f5f4' }}>
                        <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: st[2], color: st[1], whiteSpace: 'nowrap' }}>{st[0]}</span>
                        <div style={{ flex: 1 }}>
                          <p style={{ margin: 0, fontSize: 13.5, fontWeight: 500 }}>{i.item}
                            {i.impact && <span style={{ marginLeft: 8, fontSize: 10.5, fontWeight: 700, color: IMP[i.impact] || '#78716c' }}>{i.impact} etki</span>}
                            {i.difficulty && <span style={{ marginLeft: 6, fontSize: 10.5, color: '#a8a29e' }}>· {i.difficulty}</span>}
                          </p>
                          {i.note && <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#57534e' }}>{i.note}</p>}
                          {i.solution && <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#0c4a6e', background: '#f0f9ff', border: '1px solid #e0f2fe', borderRadius: 7, padding: '6px 9px' }}>💡 <b>Çözüm:</b> {i.solution}</p>}
                          {i.fix_log && <p style={{ margin: '3px 0 0', fontSize: 11.5, color: '#16a34a' }}>🔧 {i.fix_log}</p>}
                          {i.fixable && <div style={{ marginTop: 5 }}><FixButton id={i.id} item={i.item} /></div>}
                        </div>
                      </div>
                    );
                  })}
                {list.every((i) => i.status !== 'eksik' && i.status !== 'kismi') && (
                  <p className="sub" style={{ margin: 0 }}>Bu kategoride açık eksik yok ✓</p>
                )}
              </div>
            );
          })}
          <p className="sub">Yalnızca eksik/kısmi maddeler listelenir; "tamam" işaretliler skorlara dahildir. 136 maddelik Shopify SEO kontrol listesi — durumlar panel verileri + canlı site kontrolleriyle aylık güncellenir.</p>
        </>
      )}
    </>
  );
}
