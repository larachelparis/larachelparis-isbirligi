'use client';
import { useMemo, useState, useTransition } from 'react';
import { saveGroup, deleteGroup } from '../groupActions';
import { EMPTY_CRITERIA, PORTAL_STATUS, normalizeCriteria, matchInfluencer, splitMulti, toRecipients } from '../groupCriteria';

const inp = { width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #e7e5e4', fontSize: 13.5, fontFamily: 'inherit', background: '#fff', minWidth: 0 };
const lbl = { display: 'grid', gap: 4, fontSize: 12.5, color: '#57534e', fontWeight: 600 };
const grid = { display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' };
const h2 = { fontSize: 14, margin: '0 0 10px' };
const btn = { padding: '6px 12px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: '#1c1917' };
const btnPrimary = { ...btn, background: '#1c1917', borderColor: '#1c1917', color: '#fff', padding: '9px 18px', fontSize: 13.5 };
const chip = (on) => ({ padding: '5px 11px', borderRadius: 999, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', border: `1px solid ${on ? '#1c1917' : '#e7e5e4'}`, background: on ? '#1c1917' : '#fff', color: on ? '#fff' : '#44403c' });
const check = { display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, color: '#1c1917' };
const n = (v) => (v == null ? '–' : Number(v).toLocaleString('tr-TR'));
const lower = (s) => String(s || '').toLocaleLowerCase('tr');
const SHOW = 150;

// Seçenekleri mevcut kayıtlardan çıkar: formdaki metinlerle birebir eşleşsin.
function optionsOf(influencers, field) {
  const count = new Map();
  for (const i of influencers) for (const v of splitMulti(i[field])) count.set(v, (count.get(v) || 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v);
}

function Chips({ label, options, value, onChange, labels }) {
  const toggle = (o) => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o]);
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <span style={{ fontSize: 12.5, color: '#57534e', fontWeight: 600 }}>{label}{value.length > 1 ? ' (herhangi biri)' : ''}</span>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {options.map((o) => <button type="button" key={o} onClick={() => toggle(o)} style={chip(value.includes(o))} aria-pressed={value.includes(o)}>{labels?.[o] || o}</button>)}
      </div>
    </div>
  );
}

function Row({ i, tag, action }) {
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '7px 0', borderTop: '1px solid #f5f5f4', fontSize: 13 }}>
      <div style={{ flex: '1 1 auto', minWidth: 0 }}>
        <b>{i.full_name || '(adsız)'}</b>
        {tag && <span style={{ marginLeft: 6, fontSize: 11.5, fontWeight: 700, color: '#2563eb' }}>{tag}</span>}
        {i.worked && <span style={{ marginLeft: 6, fontSize: 11.5, fontWeight: 700, color: '#16a34a' }}>✓ Çalışıldı</span>}
        {i.email_opt_out && <span style={{ marginLeft: 6, fontSize: 11.5, fontWeight: 700, color: '#b91c1c' }}>E-posta istemiyor</span>}
        <div style={{ color: '#78716c', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {[i.email || 'E-posta yok', i.ig_handle && `IG ${i.ig_handle} (${n(i.ig_followers)})`, i.tt_handle && `TT ${i.tt_handle} (${n(i.tt_followers)})`,
            i.engagement_rate != null && `%${i.engagement_rate}`, i.city].filter(Boolean).join(' · ')}
        </div>
      </div>
      {action}
    </div>
  );
}

export default function GroupEditor({ group, members, influencers }) {
  const [name, setName] = useState(group?.name || '');
  const [note, setNote] = useState(group?.note || '');
  const [c, setC] = useState({ ...EMPTY_CRITERIA, ...(group?.criteria || {}) });
  const [include, setInclude] = useState(() => members.filter((m) => m.mode === 'include').map((m) => Number(m.influencer_id)));
  const [exclude, setExclude] = useState(() => members.filter((m) => m.mode === 'exclude').map((m) => Number(m.influencer_id)));
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const set = (k) => (v) => setC((p) => ({ ...p, [k]: v }));
  const setEv = (k) => (e) => set(k)(e.target.value);

  const opts = useMemo(() => ({
    skin: optionsOf(influencers, 'skin_types'), hair: optionsOf(influencers, 'hair_types'), content: optionsOf(influencers, 'content_types'),
  }), [influencers]);

  const { list, byCriteria, excluded } = useMemo(() => {
    const norm = normalizeCriteria(c);
    const inc = new Set(include);
    const exc = new Set(exclude);
    const matched = new Set(influencers.filter((i) => matchInfluencer(i, norm)).map((i) => i.id));
    return {
      byCriteria: matched,
      list: influencers.filter((i) => !exc.has(i.id) && (inc.has(i.id) || matched.has(i.id))),
      excluded: influencers.filter((i) => exc.has(i.id)),
    };
  }, [c, include, exclude, influencers]);
  const stats = useMemo(() => toRecipients(list), [list]);

  const inList = useMemo(() => new Set(list.map((i) => i.id)), [list]);
  const found = useMemo(() => {
    const q = lower(search).trim();
    if (q.length < 2) return [];
    return influencers.filter((i) => !inList.has(i.id) && lower(`${i.full_name} ${i.email} ${i.ig_handle} ${i.tt_handle}`).includes(q)).slice(0, 8);
  }, [search, influencers, inList]);

  const shown = useMemo(() => {
    const q = lower(filter).trim();
    return q ? list.filter((i) => lower(`${i.full_name} ${i.email} ${i.ig_handle} ${i.tt_handle}`).includes(q)) : list;
  }, [filter, list]);

  const add = (id) => { setExclude((p) => p.filter((x) => x !== id)); setInclude((p) => (p.includes(id) ? p : [...p, id])); };
  // Kritere uyan kişi "çıkarılanlar"a geçer; yalnız elle eklenmiş kişi listeden düşer.
  const remove = (id) => { setInclude((p) => p.filter((x) => x !== id)); if (byCriteria.has(id)) setExclude((p) => (p.includes(id) ? p : [...p, id])); };

  const save = () => {
    setError('');
    start(async () => {
      const res = await saveGroup({ id: group?.id, name, note, criteria: c, include, exclude, member_count: list.length });
      if (res?.error) setError(res.error);
    });
  };

  const off = c.manual_only;
  return (
    <>
      <div className="card">
        <div style={{ ...grid, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
          <label style={lbl}>Grup adı<input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Örn. Karma cilt · 10K+ Instagram" style={inp} /></label>
          <label style={lbl}>Not (isteğe bağlı)<input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Bu grubu ne için kullanıyorsun?" style={inp} /></label>
        </div>
      </div>

      <div className="card">
        <h2 style={h2}>Kriterler</h2>
        <label style={{ ...check, marginBottom: 12 }}>
          <input type="checkbox" checked={off} onChange={(e) => set('manual_only')(e.target.checked)} />
          Kriter kullanma; yalnız aşağıdan elle eklediğim kişiler
        </label>
        <fieldset disabled={off} style={{ border: 0, padding: 0, margin: 0, opacity: off ? 0.45 : 1, display: 'grid', gap: 14 }}>
          <div style={grid}>
            <label style={lbl}>Instagram takipçi (en az)<input inputMode="numeric" value={c.ig_min ?? ''} onChange={setEv('ig_min')} placeholder="10000" style={inp} /></label>
            <label style={lbl}>Instagram takipçi (en çok)<input inputMode="numeric" value={c.ig_max ?? ''} onChange={setEv('ig_max')} style={inp} /></label>
            <label style={lbl}>TikTok takipçi (en az)<input inputMode="numeric" value={c.tt_min ?? ''} onChange={setEv('tt_min')} style={inp} /></label>
            <label style={lbl}>TikTok takipçi (en çok)<input inputMode="numeric" value={c.tt_max ?? ''} onChange={setEv('tt_max')} style={inp} /></label>
            <label style={lbl}>YouTube abone (en az)<input inputMode="numeric" value={c.yt_min ?? ''} onChange={setEv('yt_min')} style={inp} /></label>
            <label style={lbl}>Etkileşim oranı (en az %)<input inputMode="decimal" value={c.er_min ?? ''} onChange={setEv('er_min')} placeholder="2,5" style={inp} /></label>
          </div>
          <div style={grid}>
            <label style={lbl}>İş birliği şekli
              <select value={c.collab} onChange={setEv('collab')} style={inp}>
                <option value="">Fark etmez</option><option value="barter">Ürün karşılığı çalışan</option><option value="paid">Ücretli çalışan</option>
              </select>
            </label>
            <label style={lbl}>Daha önce çalışıldı
              <select value={c.worked} onChange={setEv('worked')} style={inp}>
                <option value="">Fark etmez</option><option value="yes">Evet</option><option value="no">Hayır</option>
              </select>
            </label>
            <label style={lbl}>Affiliate anlaşması
              <select value={c.affiliate} onChange={setEv('affiliate')} style={inp}>
                <option value="">Fark etmez</option><option value="yes">Var</option><option value="no">Yok / bilinmiyor</option>
              </select>
            </label>
            <label style={lbl}>Şehir<input value={c.city} onChange={setEv('city')} placeholder="İstanbul" style={inp} /></label>
          </div>
          <Chips label="Cilt tipi" options={opts.skin} value={c.skin} onChange={set('skin')} />
          <Chips label="Saç tipi" options={opts.hair} value={c.hair} onChange={set('hair')} />
          <Chips label="İçerik türü" options={opts.content} value={c.content} onChange={set('content')} />
          <Chips label="Portal durumu" options={Object.keys(PORTAL_STATUS)} labels={PORTAL_STATUS} value={c.portal} onChange={set('portal')} />
          <label style={check}><input type="checkbox" checked={c.has_email} onChange={(e) => set('has_email')(e.target.checked)} /> Yalnız e-postası olanlar</label>
        </fieldset>
        <p className="sub" style={{ margin: '12px 0 0', fontSize: 12.5 }}>
          Takipçi ya da etkileşim aralığı girersen o bilgisi boş olan kişiler listeye girmez. Şehir bilgisi yalnız portaldan kaydolanlarda var.
        </p>
      </div>

      <div className="card">
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
          <h2 style={{ ...h2, margin: 0 }}>Eşleşen kişiler: {n(list.length)}</h2>
          <span className="sub" style={{ fontSize: 12.5 }}>
            {[`${n(stats.recipients.length)} adrese gönderilebilir`, stats.duplicates ? `${n(stats.duplicates)} mükerrer adres` : null,
              stats.noEmail ? `${n(stats.noEmail)} e-postasız` : null, stats.optedOut ? `${n(stats.optedOut)} e-posta istemiyor` : null,
              `toplam ${n(influencers.length)} kayıt içinden`].filter(Boolean).join(' · ')}
          </span>
        </div>

        <div style={{ margin: '12px 0 4px' }}>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Elle kişi ekle: ad, e-posta ya da kullanıcı adı yaz" style={inp} />
          {found.map((i) => <Row key={i.id} i={i} action={<button type="button" onClick={() => add(i.id)} style={btn}>Ekle</button>} />)}
          {search.trim().length >= 2 && !found.length && <p className="sub" style={{ margin: '6px 0 0', fontSize: 12.5 }}>Listede olmayan eşleşme yok.</p>}
        </div>

        <div style={{ marginTop: 14 }}>
          {list.length > 10 && <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Listede ara (çıkarmak istediğin kişiyi bul)" style={{ ...inp, marginBottom: 4 }} />}
          {shown.slice(0, SHOW).map((i) => (
            <Row key={i.id} i={i} tag={include.includes(i.id) && !byCriteria.has(i.id) ? 'Elle eklendi' : null}
              action={<button type="button" onClick={() => remove(i.id)} style={btn}>Çıkar</button>} />
          ))}
          {shown.length > SHOW && <p className="sub" style={{ margin: '8px 0 0', fontSize: 12.5 }}>İlk {SHOW} kişi gösteriliyor; {n(shown.length - SHOW)} kişi daha var. Belirli birini bulmak için listede ara.</p>}
          {!list.length && <p className="sub" style={{ margin: 0 }}>Bu kriterlere uyan kimse yok.</p>}
        </div>

        {excluded.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <b style={{ fontSize: 13 }}>Elle çıkarılanlar ({excluded.length})</b>
            {excluded.map((i) => <Row key={i.id} i={i} action={<button type="button" onClick={() => setExclude((p) => p.filter((x) => x !== i.id))} style={btn}>Geri al</button>} />)}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 24 }}>
        <button type="button" onClick={save} disabled={pending} style={{ ...btnPrimary, opacity: pending ? 0.6 : 1 }}>{pending ? 'Kaydediliyor…' : `Grubu kaydet (${n(list.length)} kişi)`}</button>
        <span className="sub" style={{ fontSize: 12.5 }}>Kaydetmek e-posta göndermez.</span>
        {error && <span role="alert" style={{ color: '#b91c1c', fontSize: 13, fontWeight: 600 }}>{error}</span>}
        {group?.id && (
          <form action={deleteGroup} style={{ marginLeft: 'auto' }} onSubmit={(e) => { if (!window.confirm(`“${group.name}” grubu silinsin mi? Kişiler silinmez, yalnız grup tanımı silinir.`)) e.preventDefault(); }}>
            <input type="hidden" name="id" value={group.id} />
            <button style={{ ...btn, color: '#b91c1c' }}>Grubu sil</button>
          </form>
        )}
      </div>
    </>
  );
}
