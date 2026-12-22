import Link from 'next/link';
import { notFound } from 'next/navigation';
import Shell from '../../../components/Shell';
import ActionForm from '../../../components/ActionForm';
import { applyToCampaign } from '../../actions';
import { requireMember, PAID_NOTICE, COLLAB_LABEL, PLATFORM_LABEL, STATUS_LABEL, tl, tarih } from '../../../lib/portal';
import { BRAND } from '../../../lib/brand';

export const dynamic = 'force-dynamic';

function Fact({ label, children }) {
  if (children == null || children === '' || children === false) return null;
  return <div><span>{label}</span>{children}</div>;
}

function Block({ title, text }) {
  if (!text) return null;
  return (<><h2>{title}</h2><p className="pre">{text}</p></>);
}

export default async function Proje({ params }) {
  const id = Number(params.id);
  if (!Number.isInteger(id)) notFound();
  const { supabase, me } = await requireMember();

  const { data: c } = await supabase.from('campaigns').select('*').eq('id', id).maybeSingle();
  if (!c) notFound();
  const { data: apps } = await supabase.rpc('portal_my_applications');
  const mine = (apps || []).find((a) => a.campaign_id === id);
  const hasAddress = (me?.address || '').trim().length >= 10;

  const sure = c.video_seconds_min || c.video_seconds_max
    ? [c.video_seconds_min, c.video_seconds_max].filter(Boolean).join('–') + ' sn'
    : null;

  return (
    <Shell me={me} title="Proje">
      <Link href="/projeler" className="back">← Projeler</Link>
      {c.collab_type === 'paid' && (
        <div className="notice" role="note"><b>Ücretli iş birliği</b>{PAID_NOTICE}</div>
      )}
      {c.cover_image && <img className="cover" src={c.cover_image} alt="" />}
      <h1>{c.title}</h1>
      {c.summary && <p className="lead">{c.summary}</p>}

      <div>
        <div className="facts">
          <Fact label="İş birliği">
            {COLLAB_LABEL[c.collab_type]}{c.collab_type === 'paid' && c.fee_amount ? ` · ${tl(c.fee_amount)}` : ''}
          </Fact>
          <Fact label="Ürün değeri">{c.product_value ? tl(c.product_value) : null}</Fact>
          <Fact label="Platform">{(c.platforms || []).map((p) => PLATFORM_LABEL[p] || p).join(', ')}</Fact>
          <Fact label="İçerik tipi">{(c.content_types || []).join(', ')}</Fact>
          <Fact label="Video süresi">{sure}</Fact>
          <Fact label="İçerik adedi">{c.content_count}</Fact>
          <Fact label="Teslim süresi">{c.delivery_days ? `Ürün ulaştıktan sonra ${c.delivery_days} gün` : null}</Fact>
          <Fact label="Son başvuru">{tarih(c.apply_deadline)}</Fact>
          <Fact label="Kontenjan">{c.quota ? `${c.quota} kişi` : null}</Fact>
          <Fact label="En az takipçi">{c.min_followers ? c.min_followers.toLocaleString('tr-TR') : null}</Fact>
          <Fact label="Cilt tipi">{c.skin_types}</Fact>
          <Fact label="Saç tipi">{c.hair_types}</Fact>
          <Fact label="Şehir">{c.cities}</Fact>
        </div>
        {Array.isArray(c.products) && c.products.length > 0 && (
          <>
            <h2>Gönderilecek ürünler</h2>
            <ul>{c.products.map((p, i) => <li key={i}>{p.title}</li>)}</ul>
          </>
        )}
      </div>

      <Block title="Brief" text={c.brief} />
      <Block title="Yapılacaklar" text={c.dos} />
      <Block title="Yapılmayacaklar" text={c.donts} />
      <Block title="Etiket ve hashtag'ler" text={c.hashtags} />

      {(c.hook_options || c.hold || c.cta || c.cta_goals?.length > 0) && (
        <section className="script" aria-label="Senaryo şablonu">
          <h2>Senaryo şablonu</h2>
          <p className="script-note">Önerilen akış; kendi dilinle, doğal anlatman yeterli.</p>
          {c.hook_options && (<><h3>1 · Hook <small>ilk 3 saniye — bir seçenek seç</small></h3><p className="pre">{c.hook_options}</p></>)}
          {c.hold && (<><h3>2 · Hold <small>orta bölüm</small></h3><p className="pre">{c.hold}</p></>)}
          {(c.cta || c.cta_goals?.length > 0) && (
            <>
              <h3>3 · CTA <small>kapanış</small></h3>
              {c.cta_goals?.length > 0 && <div className="script-goals">{c.cta_goals.map((g) => <span key={g}>{g}</span>)}</div>}
              {c.cta && <p className="pre">{c.cta}</p>}
            </>
          )}
        </section>
      )}

      {(c.usage_ads || c.wants_spark_code || c.wants_ig_partnership) && (
        <>
          <h2>Kullanım hakkı</h2>
          <ul>
            {c.usage_ads && <li>İçerik {BRAND.name} reklamlarında kullanılabilir.</li>}
            {c.wants_spark_code && <li>TikTok Spark kodu istenir.</li>}
            {c.wants_ig_partnership && <li>Instagram ortaklık reklamı izni istenir.</li>}
          </ul>
        </>
      )}

      <h2>Başvuru</h2>
      {mine ? (
        <div className="card">
          Bu projeye başvurdun. Durum: <strong>{STATUS_LABEL[mine.status] || mine.status}</strong>.{' '}
          <Link href="/basvurularim">Başvurularım</Link>
        </div>
      ) : !hasAddress ? (
        <div className="card">
          Başvurmak için önce <Link href="/profil">profiline teslimat adresini ekle</Link>.
        </div>
      ) : (
        <div className="card">
          <ActionForm action={applyToCampaign} label="Başvur" hideOnOk okText="Başvurun alındı. Sonucu e-postayla bildireceğiz.">
            <input type="hidden" name="campaign_id" value={c.id} />
            <p className="small muted">Ürün şu adrese gönderilir: {me.address}</p>
            <label className="field">
              <span>Eklemek istediğin not (isteğe bağlı)</span>
              <textarea name="note" rows={3} maxLength={1000} />
            </label>
          </ActionForm>
        </div>
      )}
    </Shell>
  );
}
