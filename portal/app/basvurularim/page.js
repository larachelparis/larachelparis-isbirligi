import Link from 'next/link';
import Shell from '../../components/Shell';
import ActionForm from '../../components/ActionForm';
import PortalChat from '../../components/PortalChat';
import InvoiceUpload from '../../components/InvoiceUpload';
import { withdrawApplication, respondOffer } from '../actions';
import { requireMember, COLLAB_LABEL, STATUS_LABEL, PAYMENT_LABEL, STAGES, stageOf, statusTone, tl, tarih, contentDue, dueText } from '../../lib/portal';
import { BRAND } from '../../lib/brand';

export const dynamic = 'force-dynamic';

const SENDE = ['offered', 'delivered', 'revision', 'content_approved'];
const KAPALI = ['rejected', 'cancelled'];

// Filtre çipleri: Tümü, Sıra sende, iş akışı adımları (Onay+Kargo birlikte), Kapananlar.
const FILTERS = [
  { key: '', label: 'Tümü', test: () => true },
  { key: 'sende', label: 'Sıra sende', test: (a) => SENDE.includes(a.status) },
  { key: 'basvuru', label: 'Değerlendirmede', test: (a) => stageOf(a.status) === 'basvuru' },
  { key: 'kargo', label: 'Onay ve kargo', test: (a) => ['onay', 'kargo'].includes(stageOf(a.status)) },
  { key: 'cekim', label: 'Çekim', test: (a) => stageOf(a.status) === 'cekim' },
  { key: 'inceleme', label: 'İnceleme', test: (a) => stageOf(a.status) === 'inceleme' },
  { key: 'yayin', label: 'Yayın', test: (a) => stageOf(a.status) === 'yayin' },
  { key: 'tamam', label: 'Tamamlanan', test: (a) => stageOf(a.status) === 'tamam' },
  { key: 'kapali', label: 'Kapanan', test: (a) => KAPALI.includes(a.status) },
];
// İş akışındaki "onay" adımı Onay ve kargo çipine düşer.
const ALIAS = { onay: 'kargo' };

function Progress({ status }) {
  const idx = STAGES.findIndex((s) => s.key === stageOf(status));
  if (idx < 0) return null;
  return (
    <ol className="mini-flow" aria-label={`Aşama: ${STAGES[idx].label}`}>
      {STAGES.map((s, i) => (
        <li key={s.key} className={i < idx ? 'done' : i === idx ? 'now' : undefined} title={s.label}>
          <span>{s.label}</span>
        </li>
      ))}
    </ol>
  );
}

export default async function Basvurularim({ searchParams }) {
  const openId = Number(searchParams?.mesaj) || null;
  const raw = ALIAS[searchParams?.durum] || searchParams?.durum || '';
  const durum = FILTERS.some((f) => f.key === raw) ? raw : '';
  const { supabase, me } = await requireMember();
  const { data: apps } = await supabase.rpc('portal_my_applications');
  const all = apps || [];
  const active = FILTERS.find((f) => f.key === durum);
  const list = all.filter(active.test);

  return (
    <Shell me={me} wide title="Başvurularım">
      <h1>Başvurularım</h1>
      <p className="lead">Başvurduğun projeler, kargo durumu ve ekiple yazışmaların burada.</p>

      {all.length > 0 && (
        <nav className="chips" aria-label="Başvuru filtresi">
          {FILTERS.map((f) => {
            const n = all.filter(f.test).length;
            if (!n && f.key && f.key !== durum) return null;
            return (
              <Link key={f.key || 'hepsi'} href={f.key ? `/basvurularim?durum=${f.key}` : '/basvurularim'}
                className="chip" aria-current={f.key === durum ? 'page' : undefined}>
                {f.label} <span className="chip-n">{n}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {!all.length && (
        <div className="empty">Henüz başvurun yok. <Link href="/projeler">Açık projelere göz at.</Link></div>
      )}
      {all.length > 0 && !list.length && (
        <div className="empty">Bu adımda başvurun yok. <Link href="/basvurularim">Tümünü gör.</Link></div>
      )}

      <div className="app-list">
        {list.map((a) => (
          <article key={a.id} className="card app-card">
            <div className="row">
              <Link href={`/proje/${a.campaign_id}`} className="app-title">{a.title}</Link>
              <span className={`pill tone-${statusTone(a.status)}`}>{STATUS_LABEL[a.status] || a.status}</span>
            </div>
            <ul className="tags">
              <li className="tag">{COLLAB_LABEL[a.collab_type]}{a.fee_amount ? ` · ${tl(a.fee_amount)}` : ''}</li>
              {a.payment_status !== 'none' && PAYMENT_LABEL[a.payment_status] && <li className="tag">{PAYMENT_LABEL[a.payment_status]}</li>}
              <li className="tag">Başvuru {tarih(a.created_at)}</li>
            </ul>
            <Progress status={a.status} />
            {a.status === 'offered' && (
              <div className="offer-box">
                <p><b>{BRAND.name} ekibi seni bu projeye davet etti.</b> Detaylar proje sayfasında, ekibin notu aşağıdaki yazışmada. Kabul edersen ürünün profilindeki adrese gönderilir.</p>
                <div className="offer-actions">
                  <ActionForm action={respondOffer} label="Teklifi kabul et" hideOnOk okText="Teklifi kabul ettin. Ürün hazırlanınca kargo bilgisini burada göreceksin.">
                    <input type="hidden" name="application_id" value={a.id} />
                    <input type="hidden" name="accept" value="1" />
                    <label className="field">
                      <span>Ekibe not (isteğe bağlı)</span>
                      <input name="note" maxLength={1000} placeholder="Örn. çekimi hafta sonu yapabilirim" />
                    </label>
                  </ActionForm>
                  <ActionForm action={respondOffer} label="Bu sefer geçiyorum" variant="ghost" hideOnOk okText="Teklifi geri çevirdin. Teşekkürler!">
                    <input type="hidden" name="application_id" value={a.id} />
                    <input type="hidden" name="accept" value="0" />
                  </ActionForm>
                </div>
              </div>
            )}
            {contentDue(a) && (
              <p className={`due-line${contentDue(a).overdue ? ' late' : contentDue(a).left <= 2 ? ' soon' : ''}`}>
                {dueText(contentDue(a))} · son tarih {tarih(contentDue(a).due)}
              </p>
            )}
            {a.cargo_tracking && (
              <p className="small cargo">Kargo: {a.cargo_company} · takip no <b>{a.cargo_tracking}</b></p>
            )}
            {a.status === 'applied' && (
              <ActionForm action={withdrawApplication} label="Başvuruyu geri çek" variant="ghost" hideOnOk okText="Başvuru geri çekildi.">
                <input type="hidden" name="application_id" value={a.id} />
              </ActionForm>
            )}
            {a.collab_type === 'paid' && (
              <InvoiceUpload applicationId={a.id} invoices={a.invoices || []} canUpload={!KAPALI.includes(a.status)} />
            )}
            <PortalChat applicationId={a.id} title={a.title} count={a.message_count || 0} unread={a.unread || 0}
              closed={a.status === 'cancelled'} autoOpen={openId === a.id} />
          </article>
        ))}
      </div>
    </Shell>
  );
}
