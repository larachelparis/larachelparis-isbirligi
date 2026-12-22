import { createClient } from '../../lib/supabase/server';
import { addPlanItem, addRecurringTask } from '../actions';
import MultiPicker from '../MultiPicker';
import SaveButton from '../SaveButton';
import Roadmap from './Roadmap';
import RecurringList from './RecurringList';
import { catColor, STATUS_DOT, STATUS_LABEL } from '../../lib/planColors';

const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const AYGUN = Array.from({ length: 31 }, (_, i) => i + 1);
const recRow = { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', padding: '8px 0', borderTop: '1px solid #f5f5f4' };
const recSave = { padding: '6px 11px', borderRadius: 7, border: '1px solid #e7e5e4', background: '#fff', color: '#16a34a', fontSize: 12, cursor: 'pointer' };
const recDel = { padding: '6px 9px', borderRadius: 7, border: '1px solid #fecaca', background: '#fff', color: '#dc2626', fontSize: 12, cursor: 'pointer' };
const recAdd = { padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 500, cursor: 'pointer' };

export const dynamic = 'force-dynamic';

const STATUS = {
  planlandi: ['Planlandı', '#eef2f7', '#64748b', '#dfe6ef'],
  devam: ['Devam ediyor', '#dbeafe', '#1d4ed8', '#bfdbfe'],
  tamamlandi: ['Tamamlandı', '#dcfce7', '#15803d', '#bbf7d0'],
  risk: ['Riskli / gecikti', '#ffe1e6', '#be123c', '#fecdd3'],
};
const inS = { padding: '6px 8px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 12.5 };
const dim = (y, m) => new Date(y, m, 0).getDate();
const overlaps = (it, year) => { if (!it.start_date) return false; const sy = +it.start_date.slice(0, 4); const ey = +(it.end_date || it.start_date).slice(0, 4); return !(sy > year || ey < year); };

export default async function Strateji({ searchParams }) {
  const now = new Date();
  const year = Number(searchParams?.yil) || now.getFullYear();
  const supabase = createClient();
  const { data: plans } = await supabase.from('plan_items').select('*').order('start_date', { ascending: true });
  const { data: members } = await supabase.from('team_members').select('id,name').eq('active', true).order('sort_order', { ascending: true, nullsFirst: false }).order('id', { ascending: true });
  const memById = Object.fromEntries((members || []).map((m) => [m.id, m.name]));
  const { data: recurring } = await supabase.from('recurring_tasks').select('*');
  const weekly = (recurring || []).filter((r) => (r.period || 'weekly') !== 'monthly').sort((a, b) => (a.weekday || 0) - (b.weekday || 0));
  const monthly = (recurring || []).filter((r) => r.period === 'monthly').sort((a, b) => (a.monthday || 0) - (b.monthday || 0));
  const list = plans || [];
  const inYear = list.filter((it) => overlaps(it, year));
  const allCats = [...new Set(list.map((it) => (it.category || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
  const yearCats = [...new Set(inYear.map((it) => it.category || 'Genel'))];

  const showToday = year === now.getFullYear();
  const todayFrac = (now.getMonth() + (now.getDate() - 1) / dim(now.getFullYear(), now.getMonth() + 1)) / 12;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 4 }}>
        <h1 className="h1" style={{ margin: 0 }}>Stratejik plan</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#f5f5f4', borderRadius: 9, padding: '3px 4px' }}>
          <a href={`/strateji?yil=${year - 1}`} style={{ padding: '4px 9px', borderRadius: 7, fontSize: 13, color: '#57534e', textDecoration: 'none' }}>‹ {year - 1}</a>
          <span style={{ fontSize: 15, fontWeight: 700, color: '#1c1917', minWidth: 46, textAlign: 'center' }}>{year}</span>
          <a href={`/strateji?yil=${year + 1}`} style={{ padding: '4px 9px', borderRadius: 7, fontSize: 13, color: '#57534e', textDecoration: 'none' }}>{year + 1} ›</a>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 9, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 11, color: '#a8a29e' }}>Nokta = durum:</span>
          {Object.entries(STATUS_DOT).map(([k, c]) => (
            <span key={k} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11.5, color: '#57534e' }}>
              <span style={{ width: 8, height: 8, borderRadius: 4, background: c }} />{STATUS_LABEL[k]}
            </span>
          ))}
        </div>
      </div>
      <p className="sub" style={{ marginBottom: 10 }}>1 yıllık yol haritası. Çubuk <b>rengi = kategori</b>, içindeki <b>nokta = durum</b>. Sütun genişliklerini üstten ayarla; açıklama başlığın altında.</p>

      {yearCats.length > 0 && (
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 14 }}>
          {yearCats.map((c) => { const cc = catColor(c); return (
            <span key={c} style={{ fontSize: 11.5, fontWeight: 600, color: cc[1], background: cc[0], border: `1px solid ${cc[2]}`, borderRadius: 12, padding: '2px 10px' }}>{c}</span>
          ); })}
        </div>
      )}

      <datalist id="plancats">{allCats.map((c) => <option key={c} value={c} />)}</datalist>

      <Roadmap items={inYear} memById={memById} year={year} showToday={showToday} todayFrac={todayFrac} members={members || []} />

      {/* Yeni madde */}
      <div className="card">
        <h2>Yeni plan maddesi</h2>
        <form action={addPlanItem} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 4 }}>
          <input name="title" placeholder="Başlık" required style={{ ...inS, flex: '1 1 180px' }} />
          <input name="category" list="plancats" placeholder="Kategori (seç ya da yaz)" style={{ ...inS, flex: '1 1 150px' }} />
          <label style={{ fontSize: 11.5, color: '#78716c' }}>Baş.<input type="date" name="start_date" required style={{ ...inS, marginLeft: 4 }} /></label>
          <label style={{ fontSize: 11.5, color: '#78716c' }}>Bit.<input type="date" name="end_date" style={{ ...inS, marginLeft: 4 }} /></label>
          <select name="status" style={inS}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
          <MultiPicker members={members || []} name="assignee_ids" />
          <input name="description" placeholder="Açıklama (opsiyonel) — başlığın altında görünür" style={{ ...inS, flex: '1 1 100%' }} />
          <SaveButton style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>+ Ekle</SaveButton>
        </form>
        <p className="sub" style={{ margin: '8px 0 0', fontSize: 12 }}>Sorumlu için isimlere tıkla (birden fazla). Kategoriyi listeden seç veya yeni yaz. <b>Düzenlemek/silmek için</b> takvimde maddenin yanındaki ✏️/🗑 ikonlarını kullan.</p>
      </div>

      {/* Haftalık düzenli görevler */}
      <div className="card">
        <h2>🔁 Haftalık düzenli görevler</h2>
        <p className="sub" style={{ margin: '0 0 8px' }}>Belirlenen haftanın günü geldiğinde sorumlusuna (yoksa herkese) sabah 08:30 hatırlatmasına eklenir.</p>
        <form action={addRecurringTask} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', padding: '9px', background: '#f9fafb', border: '1px solid #f0f0ef', borderRadius: 9 }}>
          <input type="hidden" name="period" value="weekly" />
          <select name="weekday" defaultValue="0" style={inS}>{GUN.map((g, i) => <option key={i} value={i}>{g}</option>)}</select>
          <input name="title" placeholder="Yeni görev (ör. Newsletter gönder)" required style={{ ...inS, flex: '1 1 200px' }} />
          <MultiPicker members={members || []} name="assignee_ids" />
          <SaveButton style={recAdd}>+ Ekle</SaveButton>
        </form>
        <RecurringList items={weekly} members={members || []} period="weekly" />
      </div>

      {/* Aylık düzenli görevler */}
      <div className="card">
        <h2>📅 Aylık düzenli görevler</h2>
        <p className="sub" style={{ margin: '0 0 8px' }}>Her ayın belirlenen gününde hatırlatmaya eklenir. Ay o güne kısaysa (ör. 31) ayın son günü tetiklenir.</p>
        <form action={addRecurringTask} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', padding: '9px', background: '#f9fafb', border: '1px solid #f0f0ef', borderRadius: 9 }}>
          <input type="hidden" name="period" value="monthly" />
          <select name="monthday" defaultValue="1" style={inS}>{AYGUN.map((d) => <option key={d} value={d}>Her ayın {d}.</option>)}</select>
          <input name="title" placeholder="Yeni görev (ör. Aylık rapor hazırla)" required style={{ ...inS, flex: '1 1 200px' }} />
          <MultiPicker members={members || []} name="assignee_ids" />
          <SaveButton style={recAdd}>+ Ekle</SaveButton>
        </form>
        <RecurringList items={monthly} members={members || []} period="monthly" />
      </div>
    </>
  );
}
