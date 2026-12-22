import Link from 'next/link';
import ProjectCard from './ProjectCard';
import Icon from './Icon';
import { STAGES, stageOf, profileChecklist, greeting, isOpen, contentDue, dueText } from '../lib/portal';
import { LEVEL } from '../lib/levels';
import { BRAND } from '../lib/brand';

// Ana sayfa görünümü: karşılama + 4 sayaç, iş akışı, profil tamamlama, yeni projeler.
// Veriyi sayfa (app/page.js) çeker; bu bileşen yalnız hesaplar ve çizer.
export default function Dashboard({ me, campaigns, apps, level }) {
  const lv = level ? LEVEL[level.level] : null;
  const list = apps || [];
  const applied = new Set(list.map((a) => a.campaign_id));
  const openToApply = (campaigns || []).filter((c) => !applied.has(c.id) && isOpen(c));
  const byStage = Object.fromEntries(STAGES.map((s) => [s.key, 0]));
  for (const a of list) {
    const k = stageOf(a.status);
    if (k) byStage[k] += 1;
  }
  const unread = list.reduce((n, a) => n + (Number(a.unread) || 0), 0);
  const inStatus = (...st) => list.filter((a) => st.includes(a.status)).length;
  const offers = list.filter((a) => a.status === 'offered');
  const dues = list.map((a) => ({ a, d: contentDue(a) })).filter((x) => x.d).sort((x, y) => x.d.left - y.d.left);

  const stats = [
    { n: openToApply.length, label: 'Başvurabileceğin proje', sub: 'Son başvurusu geçmemiş', cta: 'Projelere bak', href: '/projeler?tur=basvurmadigim', icon: 'grid' },
    { n: inStatus('applied', 'waitlist'), label: 'Değerlendirilen başvuru', sub: 'Ekip inceliyor', cta: 'Başvurularım', href: '/basvurularim?durum=basvuru', icon: 'hourglass' },
    { n: inStatus('approved', 'shipped'), label: 'Kargodaki ürün', sub: 'Onaylandı ya da kargoda', cta: 'Kargoyu takip et', href: '/basvurularim?durum=kargo', icon: 'truck' },
    { n: inStatus('offered', 'delivered', 'revision', 'content_approved'), label: 'Sıra sende', sub: 'İçerik ya da paylaşım bekleniyor', cta: 'Hemen bak', href: '/basvurularim?durum=sende', icon: 'camera' },
  ];

  const firstName = (me?.full_name || '').trim().split(/\s+/)[0] || '';
  const headline = openToApply.length
    ? `${openToApply.length} proje başvurunu bekliyor`
    : list.length ? 'İş birliklerin burada' : `${BRAND.name} iş birliği paneline hoş geldin`;

  const checklist = profileChecklist(me || {});
  const doneCount = checklist.filter((s) => s.done).length;
  const pct = Math.round((doneCount / checklist.length) * 100);
  const missing = checklist.filter((s) => !s.done);

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <p className="eyebrow">{greeting()}{firstName ? `, ${firstName}` : ''}</p>
        <h1 id="hero-title">{headline}</h1>
        {lv && (
          <Link href="/seviye" className="lv-chip-link" style={{ '--lv': lv.color, '--lv-bg': lv.bg }}
            aria-label={`Seviyen: ${lv.label}. Seviyeler nasıl belirlenir?`}>
            <span className="lv-dot" aria-hidden="true">{lv.n}</span>
            {lv.label}{level.elite ? ' · Elit performans' : ''}
            <Icon name="arrow" size={13} />
          </Link>
        )}
        <div className="stats">
          {stats.map((s) => (
            <Link key={s.label} href={s.href} className={s.n ? 'stat on' : 'stat'}>
              <span className="stat-top">
                <Icon name={s.icon} size={17} />
                <span className="stat-n">{s.n}</span>
              </span>
              <b>{s.label}</b>
              <span className="stat-sub">{s.sub}</span>
              <span className="stat-cta">{s.cta} <Icon name="arrow" size={13} /></span>
            </Link>
          ))}
        </div>
        <div className="hero-actions">
          <Link href="/projeler" className="btn light"><Icon name="search" size={16} /> Projelere göz at</Link>
          <Link href="/basvurularim" className="btn glass">Başvurularım</Link>
        </div>
      </section>

      {offers.length > 0 && (
        <Link href="/basvurularim?durum=sende" className="banner">
          <span className="banner-icon"><Icon name="heart" /></span>
          <span>
            <b>{offers.length === 1 ? `Sana teklif var: ${offers[0].title}` : `${offers.length} iş birliği teklifin var`}</b>
            <span className="muted small">Ekip seni doğrudan davet etti. Kabul ya da ret için başvurularına bak.</span>
          </span>
          <span className="btn small-btn">Teklifi gör <Icon name="arrow" size={14} /></span>
        </Link>
      )}

      {dues.length > 0 && (
        <Link href="/basvurularim?durum=sende" className="banner">
          <span className="banner-icon"><Icon name="clock" /></span>
          <span>
            <b>{dueText(dues[0].d)}</b>
            <span className="muted small">{dues[0].a.title}{dues.length > 1 ? ` · ve ${dues.length - 1} iş daha` : ''}</span>
          </span>
          <span className="btn small-btn">İçeriği gönder <Icon name="arrow" size={14} /></span>
        </Link>
      )}

      {unread > 0 && (
        <Link href="/basvurularim" className="banner">
          <span className="banner-icon"><Icon name="chat" /></span>
          <span>
            <b>{unread} okunmamış mesajın var</b>
            <span className="muted small">Ekibimiz başvurunla ilgili yazdı. Yanıtlamak için başvurunu aç.</span>
          </span>
          <span className="btn small-btn">Mesajları aç <Icon name="arrow" size={14} /></span>
        </Link>
      )}

      <section className="panel-card" aria-labelledby="akis">
        <p className="eyebrow dark" id="akis">İş akışı</p>
        <p className="muted small">Bir iş birliğinin geçtiği adımlar. Renkli adımlarda başvurun var; tıklayıp o adımdakileri gör.</p>
        <ol className="flow">
          {STAGES.map((s) => {
            const n = byStage[s.key];
            return (
              <li key={s.key} className={n ? 'on' : undefined}>
                <Link href={`/basvurularim?durum=${s.key}`} className="flow-step" aria-label={`${s.label}: ${n} başvuru`}>
                  <span className="flow-icon">
                    <Icon name={s.icon} size={16} />
                    {n > 0 && <span className="flow-n">{n}</span>}
                  </span>
                  <b>{s.label}</b>
                  <span>{s.hint}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {missing.length > 0 && (
        <section className="panel-card" aria-labelledby="sonraki">
          <div className="next-head">
            <div>
              <p className="eyebrow dark">Sonraki adımlar</p>
              <h2 id="sonraki">Profilini tamamla</h2>
              <p className="muted small">Tam profil, projelerle daha hızlı eşleşmeni sağlar. <b>{missing.length} adım</b> kaldı.</p>
            </div>
            <div className="progress-box">
              <span className="pct">%{pct} <span className="muted small">{doneCount} / {checklist.length} adım</span></span>
              <span className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                <span style={{ width: `${pct}%` }} />
              </span>
              <Link href="/profil" className="btn small-btn">Profile git <Icon name="arrow" size={14} /></Link>
            </div>
          </div>
          <ul className="steps-grid">
            {missing.map((s) => (
              <li key={s.key}>
                <Link href="/profil" className="step-card">
                  <span className={`step-icon i-${s.key}`}><Icon name={s.icon} /></span>
                  <span className="step-text">
                    <b>{s.label}</b>
                    <span>{s.hint}</span>
                  </span>
                  <Icon name="arrow" size={16} className="step-arrow" />
                </Link>
              </li>
            ))}
          </ul>
          {doneCount > 0 && (
            <p className="done-row"><Icon name="checkCircle" size={16} /> {doneCount} adım tamamlandı</p>
          )}
        </section>
      )}

      <section aria-labelledby="yeni">
        <div className="section-head">
          <h2 id="yeni">Yeni projeler</h2>
          <Link href="/projeler" className="link-arrow">Tümünü gör <Icon name="arrow" size={14} /></Link>
        </div>
        {!campaigns?.length ? (
          <div className="empty">Şu an açık proje yok. Yeni proje açıldığında e-postayla haber vereceğiz.</div>
        ) : (
          <ul className="projects three">
            {campaigns.slice(0, 3).map((c) => <li key={c.id}><ProjectCard c={c} applied={applied.has(c.id)} /></li>)}
          </ul>
        )}
      </section>
    </>
  );
}
