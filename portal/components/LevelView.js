import Link from 'next/link';
import Icon from './Icon';
import { LEVELS, LEVEL, ELITE, SCORE_PARTS } from '../lib/levels';

// Seviyem sayfasının gövdesi (s = myLevel() çıktısı). Sayfa ve önizleme aynı bileşeni kullanır.
export default function LevelView({ s }) {
  const cur = LEVEL[s.level];

  let nextText = null;
  let pct = 100;
  if (s.toGo) {
    const bits = [];
    if (s.toGo.jobs) bits.push(`${s.toGo.jobs} iş birliği daha tamamla`);
    if (s.toGo.score) bits.push(`skorunu ${s.toGo.score} ve üzerine çıkar`);
    nextText = bits.length ? `${s.toGo.level.label} için ${bits.join(', ')}.` : null;
    const needJobs = s.jobs + s.toGo.jobs;
    pct = needJobs ? Math.round((s.jobs / needJobs) * 100) : 0;
  }

  return (
    <>
      <h1>Seviyem</h1>
      <p className="lead">Seviyen, bizimle yaptığın iş birliklerinden otomatik hesaplanır. Tamamladığın her iş ve zamanında, temiz teslim ettiğin her içerik seni bir üst seviyeye taşır.</p>

      <section className="lv-hero" style={{ '--lv': cur.color, '--lv-bg': cur.bg }} aria-labelledby="lv-now">
        <span className="lv-big" aria-hidden="true">{cur.n}</span>
        <div className="lv-hero-text">
          <p className="eyebrow">Şu anki seviyen</p>
          <h2 id="lv-now">{cur.label}{s.elite && <span className="lv-elite-chip">{ELITE.label}</span>}</h2>
          <p>{cur.desc}</p>
          <div className="lv-facts">
            <span><b>{s.jobs}</b> tamamlanan iş birliği</span>
            <span><b>{s.score ?? '—'}</b> skor</span>
          </div>
          {s.toGo ? (
            <div className="lv-next">
              <span className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
                aria-label={`${s.toGo.level.label} ilerlemesi`}><span style={{ width: `${pct}%` }} /></span>
              {nextText && <p>{nextText}</p>}
            </div>
          ) : <p className="lv-top">En üst seviyedesin. Teşekkürler!</p>}
        </div>
      </section>

      <section className="panel-card" aria-labelledby="lv-skor">
        <p className="eyebrow dark" id="lv-skor">Skorun</p>
        {s.parts ? (
          <>
            <p className="muted small">0–100 arası. Üç bileşenin ağırlıklı ortalaması; her biri aşağıda.</p>
            <ul className="lv-parts">
              {SCORE_PARTS.map((p) => (
                <li key={p.key}>
                  <div className="lv-part-top"><b>{p.label}</b><span>%{p.weight} ağırlık</span></div>
                  <span className="lv-bar"><span style={{ width: `${s.parts[p.key]}%` }} /></span>
                  <div className="lv-part-val">{s.parts[p.key]} / 100</div>
                  <p>{p.tip}</p>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <p className="muted small">İlk iş birliğini tamamladığında skorun burada görünür. Skor üç şeye bakar:</p>
            <ul className="lv-parts">
              {SCORE_PARTS.map((p) => (
                <li key={p.key}>
                  <div className="lv-part-top"><b>{p.label}</b><span>%{p.weight} ağırlık</span></div>
                  <p>{p.tip}</p>
                </li>
              ))}
            </ul>
            <Link href="/projeler" className="btn small-btn" style={{ marginTop: 14 }}><Icon name="search" size={15} /> Projelere göz at</Link>
          </>
        )}
      </section>

      <section className="panel-card" aria-labelledby="lv-hepsi">
        <p className="eyebrow dark" id="lv-hepsi">Tüm seviyeler</p>
        <ol className="lv-ladder">
          {LEVELS.map((l) => {
            const here = l.key === s.level;
            const passed = l.n < cur.n;
            return (
              <li key={l.key} className={here ? 'lv-step here' : passed ? 'lv-step passed' : 'lv-step'} style={{ '--lv': l.color, '--lv-bg': l.bg }}>
                <span className="lv-num" aria-hidden="true">{passed ? <Icon name="check" size={16} /> : l.n}</span>
                <div>
                  <b className="lv-name">{l.label}{here && <span className="lv-here">Buradasın</span>}</b>
                  <p className="lv-desc">{l.desc}</p>
                  <p className="lv-need">Şart: {l.need}</p>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="lv-elite">
          <span className="lv-elite-chip">{ELITE.label}</span>
          <div>
            <p className="lv-desc">{ELITE.desc}</p>
            <p className="lv-need">Şart: {ELITE.need}</p>
          </div>
        </div>
      </section>
    </>
  );
}
