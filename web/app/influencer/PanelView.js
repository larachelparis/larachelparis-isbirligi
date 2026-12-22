import Link from 'next/link';
import NavIcon from '../NavIcon';
import { STAGES, greeting } from './stages';
import { tarih } from './portalLabels';

// İş birliği ana paneli görünümü (Kolaj marka paneli "Ana sayfa" düzeni):
// karşılama + 4 sayaç, iş akışı, yapılacaklar, yayındaki projeler. Veriyi page.js çeker.
export default function PanelView({ campaigns, apps, pending, unreadMsgs, people }) {
  const list = apps || [];
  const camps = campaigns || [];
  const st = (...s) => list.filter((a) => s.includes(a.status));
  const applied = st('applied');
  const appliedProjects = new Set(applied.map((a) => a.campaign_id)).size;
  const unread = new Set((unreadMsgs || []).map((m) => m.application_id)).size;
  const open = camps.filter((c) => c.status === 'open');
  const drafts = camps.filter((c) => c.status === 'draft');
  const today = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' }));
  const expired = open.filter((c) => c.apply_deadline && new Date(c.apply_deadline) < today);
  const LIVE = ['approved', 'shipped', 'delivered', 'content_submitted', 'revision', 'content_approved', 'published', 'completed'];
  const approvedBy = {};
  const appliedBy = {};
  for (const a of list) {
    if (LIVE.includes(a.status)) approvedBy[a.campaign_id] = (approvedBy[a.campaign_id] || 0) + 1;
    if (a.status === 'applied') appliedBy[a.campaign_id] = (appliedBy[a.campaign_id] || 0) + 1;
  }
  const full = open.filter((c) => c.quota && (approvedBy[c.id] || 0) >= c.quota);
  const payPending = list.filter((a) => a.payment_status === 'pending' && !['rejected', 'cancelled'].includes(a.status));

  const stats = [
    { n: applied.length, label: 'Seçim bekleyen başvuru', sub: appliedProjects ? `${appliedProjects} projede` : 'Bekleyen yok', cta: 'Üretici seç', href: '/influencer/basvurular?asama=basvuru', icon: 'inbox' },
    { n: st('content_submitted').length, label: 'Onayını bekleyen içerik', sub: 'Üretici yükledi', cta: 'İzle ve onayla', href: '/influencer/basvurular?asama=inceleme', icon: 'eye' },
    { n: st('approved').length, label: 'Kargoya verilecek ürün', sub: 'Onaylandı, sipariş yok', cta: 'Ürünü gönder', href: '/influencer/basvurular?asama=kargo', icon: 'truck' },
    { n: st('shipped', 'delivered', 'revision').length, label: 'Çekimi süren içerik', sub: 'Kargoda ya da çekimde', cta: 'Takip et', href: '/influencer/basvurular?asama=cekim', icon: 'camera' },
  ];

  const flow = [
    { key: 'proje', label: 'Proje', hint: 'Projeni yayınla', icon: 'grid', n: open.length, href: '/influencer/projeler' },
    ...STAGES.map((s) => ({ ...s, n: st(...s.statuses).length, href: `/influencer/basvurular?asama=${s.key}` })),
  ];

  const todos = [
    pending > 0 && { key: 'kayit', icon: 'userCheck', tone: 'violet', title: `${pending} influencer kaydı onay bekliyor`, text: 'Portaldan kendi kaydolanlar onaylanana kadar proje göremez.', href: '/influencer/basvurular?sekme=influencer' },
    unread > 0 && { key: 'mesaj', icon: 'chat', tone: 'green', title: `${unread} başvuruda okunmamış mesaj`, text: 'İçerik üreticileri yazdı; yanıt bekliyorlar.', href: '/influencer/basvurular?mesaj=1' },
    expired.length > 0 && { key: 'sure', icon: 'clock', tone: 'red', title: `Son başvurusu geçen ${expired.length} proje hâlâ yayında`, text: 'Başvuruya kapat ya da tarihi uzat.', href: '/influencer/projeler' },
    full.length > 0 && { key: 'dolu', icon: 'alert', tone: 'amber', title: `Kontenjanı dolan ${full.length} proje`, text: 'Yeni başvuru almamak için kapatmayı düşün.', href: '/influencer/projeler' },
    payPending.length > 0 && { key: 'odeme', icon: 'creditCard', tone: 'amber', title: `${payPending.length} ücretli iş ödeme bekliyor`, text: 'Faturası gelenleri ödeyip durumu güncelle.', href: '/influencer/basvurular' },
    drafts.length > 0 && { key: 'taslak', icon: 'edit', tone: 'blue', title: `${drafts.length} taslak proje`, text: 'Yayınla ya da artık gerekmiyorsa sil.', href: '/influencer/projeler' },
  ].filter(Boolean);

  const headline = applied.length ? `${applied.length} başvuru seni bekliyor` : 'Bekleyen başvuru yok';

  return (
    <>
      <section className="inf-hero" aria-labelledby="inf-hero-h">
        <p className="inf-eyebrow">{greeting()} · İş birliği paneli</p>
        <h1 id="inf-hero-h">{headline}</h1>
        <div className="inf-stats">
          {stats.map((s) => (
            <Link key={s.label} href={s.href} className={s.n ? 'inf-stat on' : 'inf-stat'}>
              <span className="inf-stat-top"><NavIcon name={s.icon} size={16} /><span className="inf-stat-n">{s.n}</span></span>
              <b>{s.label}</b>
              <span className="inf-stat-sub">{s.sub}</span>
              <span className="inf-stat-cta">{s.cta} <NavIcon name="arrow" size={12} /></span>
            </Link>
          ))}
        </div>
        <div className="inf-hero-actions">
          <Link href="/influencer/projeler/yeni" className="inf-btn light"><NavIcon name="plus" size={15} /> Yeni proje</Link>
          <Link href="/influencer/basvurular" className="inf-btn glass">Başvuruları gör</Link>
          <Link href="/influencer/kisiler" className="inf-btn glass">Kişiler ({(people || 0).toLocaleString('tr-TR')})</Link>
        </div>
      </section>

      <section className="inf-card" aria-labelledby="inf-flow-h">
        <p className="inf-eyebrow dark" id="inf-flow-h">İş akışı</p>
        <p className="sub" style={{ margin: 0 }}>Bir iş birliğinin geçtiği adımlar. Renkli adımlarda işin var; tıklayıp o adımdaki başvuruları gör.</p>
        <ol className="inf-flow">
          {flow.map((s) => (
            <li key={s.key} className={s.n ? 'on' : undefined}>
              <Link href={s.href} className="inf-flow-step">
                <span className="inf-flow-icon"><NavIcon name={s.icon} size={15} />{s.n > 0 && <span className="inf-flow-n">{s.n}</span>}</span>
                <b>{s.label}</b>
                <span>{s.hint}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="inf-card" aria-labelledby="inf-todo-h">
        <div className="inf-next-head">
          <div>
            <p className="inf-eyebrow dark">Sonraki adımlar</p>
            <h2 id="inf-todo-h">Yapılacaklar</h2>
            <p className="sub" style={{ margin: 0 }}>
              {todos.length ? <>Dikkat bekleyen <b>{todos.length} iş</b> var.</> : 'Şu an dikkat bekleyen bir iş yok.'}
            </p>
          </div>
          <Link href="/influencer/projeler/yeni" className="inf-btn dark"><NavIcon name="plus" size={14} /> Yeni proje</Link>
        </div>
        {todos.length > 0 ? (
          <ul className="inf-todos">
            {todos.map((t) => (
              <li key={t.key}>
                <Link href={t.href} className="inf-todo">
                  <span className={`inf-todo-icon t-${t.tone}`}><NavIcon name={t.icon} size={17} /></span>
                  <span className="inf-todo-text"><b>{t.title}</b><span>{t.text}</span></span>
                  <NavIcon name="arrow" size={15} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="inf-done"><NavIcon name="checkCircle" size={15} /> Her şey yolunda</p>
        )}
      </section>

      <section className="inf-card" aria-labelledby="inf-open-h">
        <div className="inf-section-head">
          <h2 id="inf-open-h">Yayındaki projeler</h2>
          <Link href="/influencer/projeler" className="inf-link">Tüm projeler <NavIcon name="arrow" size={13} /></Link>
        </div>
        {!open.length ? (
          <p className="sub" style={{ margin: 0 }}>Yayında proje yok. <Link href="/influencer/projeler/yeni" style={{ color: 'var(--accent)', fontWeight: 600 }}>Yeni proje oluştur</Link>.</p>
        ) : (
          <div className="inf-projects">
            {open.map((c) => {
              const ok = approvedBy[c.id] || 0;
              const pct = c.quota ? Math.min(100, Math.round((ok / c.quota) * 100)) : null;
              const late = c.apply_deadline && new Date(c.apply_deadline) < today;
              return (
                <Link key={c.id} href={`/influencer/basvurular?proje=${c.id}`} className="inf-project">
                  <span className="inf-project-main">
                    <b>{c.title}</b>
                    <span className="sub" style={{ margin: 0 }}>
                      {c.apply_deadline ? <span className={late ? 'inf-late' : undefined}>Son başvuru {tarih(c.apply_deadline)}</span> : 'Süresiz'}
                    </span>
                  </span>
                  <span className="inf-project-n">
                    {appliedBy[c.id] ? <span className="inf-pill alert">{appliedBy[c.id]} bekliyor</span> : null}
                  </span>
                  <span className="inf-project-quota">
                    <span>{c.quota ? `${ok} / ${c.quota} onaylı` : `${ok} onaylı`}</span>
                    {pct != null && <span className="inf-bar"><span style={{ width: `${pct}%` }} /></span>}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
