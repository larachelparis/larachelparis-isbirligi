import Link from 'next/link';
import Shell from '../../components/Shell';
import ProjectCard from '../../components/ProjectCard';
import Icon from '../../components/Icon';
import { requireMember } from '../../lib/portal';
import { BRAND } from '../../lib/brand';

export const dynamic = 'force-dynamic';

const FILTERS = [
  { key: '', label: 'Tümü', test: () => true },
  { key: 'urun', label: 'Ürün karşılığı', test: (c) => c.collab_type === 'barter' },
  { key: 'ucretli', label: 'Ücretli', test: (c) => c.collab_type === 'paid' },
  { key: 'basvurmadigim', label: 'Başvurmadıklarım', test: (c, applied) => !applied.has(c.id) },
  { key: 'basvurdugum', label: 'Başvurduklarım', test: (c, applied) => applied.has(c.id) },
];

function href(tur, q) {
  const p = new URLSearchParams();
  if (tur) p.set('tur', tur);
  if (q) p.set('q', q);
  const s = p.toString();
  return s ? `/projeler?${s}` : '/projeler';
}

export default async function Projeler({ searchParams }) {
  const tur = FILTERS.some((f) => f.key === searchParams?.tur) ? searchParams.tur : '';
  const q = (searchParams?.q || '').trim();
  const { supabase, me } = await requireMember();
  // RLS yalnız yayındaki projeleri döndürür.
  const { data: campaigns } = await supabase
    .from('campaigns')
    .select('id,title,summary,cover_image,collab_type,fee_amount,product_value,platforms,content_types,apply_deadline,quota')
    .order('published_at', { ascending: false });
  const { data: apps } = await supabase.rpc('portal_my_applications');
  const applied = new Set((apps || []).map((a) => a.campaign_id));

  const needle = q.toLocaleLowerCase('tr-TR');
  const matchesQ = (c) => !needle || `${c.title} ${c.summary || ''}`.toLocaleLowerCase('tr-TR').includes(needle);
  const base = (campaigns || []).filter(matchesQ);
  const active = FILTERS.find((f) => f.key === tur);
  const list = base.filter((c) => active.test(c, applied));

  return (
    <Shell me={me} wide title="Projeler">
      <div className="page-head">
        <div>
          <h1>Projeler</h1>
          <p className="lead">{BRAND.gen} şu an içerik üreticisi aradığı projeler. Sana uygun olana başvur.</p>
        </div>
      </div>

      <nav className="chips" aria-label="Proje filtresi">
        {FILTERS.map((f) => {
          const n = base.filter((c) => f.test(c, applied)).length;
          return (
            <Link key={f.key || 'hepsi'} href={href(f.key, q)} className="chip" aria-current={f.key === tur ? 'page' : undefined}>
              {f.label} <span className="chip-n">{n}</span>
            </Link>
          );
        })}
      </nav>

      <form className="searchbar" action="/projeler" role="search">
        {tur && <input type="hidden" name="tur" value={tur} />}
        <Icon name="search" size={16} />
        <input type="search" name="q" defaultValue={q} placeholder="Proje ya da ürün ara…" aria-label="Proje ara" />
        {q && <Link href={href(tur, '')} className="link small">Temizle</Link>}
      </form>

      <p className="result-count">{list.length} proje gösteriliyor</p>

      {!list.length ? (
        <div className="empty">
          {campaigns?.length
            ? 'Bu filtrede proje yok.'
            : 'Şu an açık proje yok. Yeni proje açıldığında e-postayla haber vereceğiz.'}
        </div>
      ) : (
        <ul className="projects">
          {list.map((c) => <li key={c.id}><ProjectCard c={c} applied={applied.has(c.id)} /></li>)}
        </ul>
      )}
    </Shell>
  );
}
