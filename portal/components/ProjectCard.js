import Link from 'next/link';
import { COLLAB_LABEL, PLATFORM_LABEL, tl, tarih } from '../lib/portal';
import { BRAND } from '../lib/brand';

// Proje kartı (ana sayfadaki "Yeni projeler" ve Projeler listesi).
export default function ProjectCard({ c, applied = false }) {
  return (
    <Link href={`/proje/${c.id}`} className="project">
      {c.cover_image
        ? <img className="cover" src={c.cover_image} alt="" loading="lazy" />
        : <span className="cover cover-empty" aria-hidden="true">{BRAND.name}</span>}
      <div className="project-body">
        <div className="row">
          <span className={c.collab_type === 'paid' ? 'pill paid' : 'pill'}>
            {COLLAB_LABEL[c.collab_type]}
            {c.collab_type === 'paid' && c.fee_amount ? ` · ${tl(c.fee_amount)}` : ''}
          </span>
          {applied && <span className="pill tone-ok">Başvuruldu</span>}
        </div>
        <span className="project-title">{c.title}</span>
        {c.summary && <p className="muted small clamp2">{c.summary}</p>}
        <ul className="tags">
          {(c.platforms || []).map((p) => <li key={p} className="tag">{PLATFORM_LABEL[p] || p}</li>)}
          {(c.content_types || []).map((t) => <li key={t} className="tag">{t}</li>)}
        </ul>
        <div className="project-foot">
          {c.apply_deadline ? <span className="deadline">Son başvuru {tarih(c.apply_deadline)}</span> : <span />}
          {c.quota ? <span>{c.quota} kişilik kontenjan</span> : null}
        </div>
      </div>
    </Link>
  );
}
