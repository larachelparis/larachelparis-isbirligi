import SaveButton from '../../SaveButton';
import ApprovalEmail from './ApprovalEmail';
import OrderStep from './OrderStep';
import RevisionBox from './RevisionBox';
import StepSubmit from './StepSubmit';
import ChatBox from './ChatBox';
import { setApplicationStatus, saveApplicationAdmin, toggleFavorite, toggleReviewed } from '../portalActions';
import { LEVEL, EMPTY_SCORE } from '../scoring';
import { ageOf } from './filters';
import { contentDue, dueLabel, dueTone } from '../deadline';
import { COLLAB, PAYMENT, tl, tarih } from '../portalLabels';

// Başvuru kartı: üstte tek hat aşama şeridi, altında yalnız bulunulan aşamanın işi.
// Durum değişikliği e-posta göndermez; e-postalar her aşamadaki kutudan, önizleyip onaylayınca gider.

const btn = { padding: '6px 12px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: '#1c1917' };
const inp = { padding: '6px 8px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 12.5, fontFamily: 'inherit', background: '#fff', minWidth: 0 };
const row = { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' };
const n = (v) => (v == null ? '–' : Number(v).toLocaleString('tr-TR'));
const kisa = (d) => (d ? new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' }).format(new Date(d)) : '');

export const STEPS = [
  ['applied', 'Başvurdu'],
  ['approved', 'Onaylandı'],
  ['shipped', 'Ürün gönderildi'],
  ['delivered', 'Teslim edildi'],
  ['content_submitted', 'İçerik geldi'],
  ['content_approved', 'İçerik onaylandı'],
  ['published', 'Yayınlandı'],
  ['completed', 'Tamamlandı'],
];
const STEP_INDEX = Object.fromEntries(STEPS.map(([s], i) => [s, i]));
// Ana hatta olmayan durumların şeritteki yeri
const PLACE = { offered: 0, waitlist: 0, rejected: 0, revision: STEP_INDEX.content_submitted };
const OFF_LINE = { offered: ['Teklif bekliyor', '#7c3aed'], waitlist: ['Yedekte', '#b45309'], rejected: ['Reddedildi', '#b91c1c'], cancelled: ['İptal edildi', '#78716c'], revision: ['Revizyon istendi', '#b45309'] };

function stepDate(a, s) {
  return { applied: a.created_at, approved: a.decided_at, shipped: a.shipped_at, delivered: a.delivered_at }[s] || null;
}

const SIDE = [['waitlist', 'Yedek'], ['rejected', 'Reddedildi'], ['revision', 'Revizyon istendi'], ['cancelled', 'İptal']];

// Durum paneli: şeritteki her aşamaya ya da alttaki yan durumlara tıklayınca durum elle değişir.
// E-posta göndermez, sipariş açmaz (setApplicationStatus).
function Pipeline({ a }) {
  const cancelled = a.status === 'cancelled';
  const cur = STEP_INDEX[a.status] ?? PLACE[a.status] ?? -1;
  const off = OFF_LINE[a.status];
  return (
    <div style={{ margin: '2px 0 12px' }}>
      <div style={{ overflowX: 'auto' }}>
        <ol style={{ display: 'flex', listStyle: 'none', margin: 0, padding: '2px 0', minWidth: 640 }}>
          {STEPS.map(([s, label], i) => {
            const done = !cancelled && (i < cur || (i === cur && a.status === 'completed'));
            const here = !cancelled && i === cur && a.status !== 'completed';
            const exact = a.status === s;
            const color = here ? (off ? off[1] : '#0B2F54') : done ? '#16a34a' : '#d6d3d1';
            const d = stepDate(a, s);
            return (
              <li key={s} aria-current={here ? 'step' : undefined} style={{ flex: 1, position: 'relative', fontSize: 11.5, lineHeight: 1.3 }}>
                {i > 0 && <span aria-hidden style={{ position: 'absolute', top: 12, right: '50%', width: '100%', height: 2, background: done || here ? '#16a34a' : '#e7e5e4' }} />}
                <form action={setApplicationStatus}>
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="status" value={s} />
                  <StepSubmit current={exact} title={exact ? `Şu anki durum: ${label}` : `Durumu “${label}” yap`}>
                    <span aria-hidden style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 20, height: 20, borderRadius: 999, background: done ? '#16a34a' : '#fff', border: `2px solid ${color}`, color: '#fff', fontSize: 11, fontWeight: 700, boxSizing: 'border-box' }}>
                      {done ? '✓' : here ? <span style={{ width: 8, height: 8, borderRadius: 999, background: color }} /> : ''}
                    </span>
                    <span style={{ display: 'block', marginTop: 4, fontWeight: here ? 700 : 500, color: here ? color : done ? '#1c1917' : '#a8a29e' }}>
                      {here && off ? off[0] : label}
                    </span>
                    {d && (done || here) && <span style={{ display: 'block', color: '#a8a29e', fontSize: 10.5 }}>{kisa(d)}</span>}
                  </StepSubmit>
                </form>
              </li>
            );
          })}
        </ol>
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 6, fontSize: 12 }}>
        <span style={{ color: '#78716c' }}>Durumu değiştirmek için bir aşamaya tıkla · diğer:</span>
        {SIDE.map(([s, label]) => {
          const on = a.status === s;
          const c = (OFF_LINE[s] || [])[1] || '#57534e';
          return (
            <form key={s} action={setApplicationStatus}>
              <input type="hidden" name="id" value={a.id} />
              <input type="hidden" name="status" value={s} />
              <StepSubmit current={on} title={on ? `Şu anki durum: ${label}` : `Durumu “${label}” yap`}
                style={{ padding: '2px 10px', borderRadius: 999, border: `1px solid ${on ? c : '#e7e5e4'}`, background: on ? c : '#fff', color: on ? '#fff' : '#57534e', fontWeight: 600, width: 'auto' }}>
                {label}
              </StepSubmit>
            </form>
          );
        })}
        <span style={{ color: '#a8a29e' }}>E-posta göndermez, sipariş açmaz.</span>
      </div>
    </div>
  );
}

function Go({ id, status, label, color, children, title }) {
  return (
    <form action={setApplicationStatus} style={row}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      {children}
      <button title={title} style={color ? { ...btn, background: color, borderColor: color, color: '#fff' } : btn}>{label}</button>
    </form>
  );
}

function Link_({ href, children }) {
  return href ? <a href={href} target="_blank" rel="noreferrer" style={{ color: '#0e7490', fontWeight: 600, overflowWrap: 'anywhere' }}>{children} ↗</a> : null;
}

function Stage({ title, hint, children, tone = '#f5f5f4', border = '#e7e5e4' }) {
  return (
    <div style={{ padding: '10px 12px', borderRadius: 10, background: tone, border: `1px solid ${border}`, marginBottom: 10, display: 'grid', gap: 8 }}>
      <div style={{ fontSize: 12, letterSpacing: 0.6, textTransform: 'uppercase', color: '#57534e', fontWeight: 700 }}>
        {title}{hint && <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 400, color: '#78716c' }}> · {hint}</span>}
      </div>
      {children}
    </div>
  );
}

function CargoForm({ a }) {
  return (
    <form action={saveApplicationAdmin} style={row}>
      <input type="hidden" name="id" value={a.id} />
      <input name="cargo_company" defaultValue={a.cargo_company || ''} placeholder="Kargo firması" style={{ ...inp, flex: '1 1 140px' }} />
      <input name="cargo_tracking" defaultValue={a.cargo_tracking || ''} placeholder="Takip no" style={{ ...inp, flex: '1 1 160px' }} />
      <SaveButton style={btn}>Kargo bilgisini kaydet</SaveButton>
    </form>
  );
}

function StageBody({ a, last, keyConfigured }) {
  const id = a.id;
  const i = a.influencers || {};
  const hasOrder = Boolean(a.shopify_order_id || a.shopify_draft_order_id);
  const campaign = { title: a.campaigns?.title, products: a.campaigns?.products || [], collab_type: a.campaigns?.collab_type };

  switch (a.status) {
    case 'offered':
      return (
        <Stage title="Doğrudan teklif" hint="kişinin portalda kabul etmesi bekleniyor" tone="#f5f3ff" border="#ddd6fe">
          <div style={{ fontSize: 13, color: '#57534e' }}>
            Teklif {a.offered_at ? tarih(a.offered_at) : ''} tarihinde gönderildi. Kabul ederse başvuru “Onaylandı”ya geçer; teklif mesajı aşağıdaki yazışmada.
          </div>
          <div style={row}><Go id={id} status="cancelled" label="Teklifi geri çek" /></div>
        </Stage>
      );
    case 'applied':
    case 'waitlist':
      return (
        <Stage title="Karar" hint="başvuruyu değerlendir">
          <div style={row}>
            <Go id={id} status="approved" label="Onayla" color="#16a34a" />
            {a.status === 'applied' && <Go id={id} status="waitlist" label="Yedeğe al" />}
            <Go id={id} status="rejected" label="Reddet" />
          </div>
        </Stage>
      );
    case 'rejected':
      return <Stage title="Reddedildi"><div style={row}><Go id={id} status="applied" label="Kararı geri al" /></div></Stage>;
    case 'approved':
      return (
        <Stage title="Ürün gönder" hint="sipariş Shopify'da açılır, depo oradan gönderir" tone="#ecfeff" border="#a5f3fc">
          <ApprovalEmail app={a} only={['approved']} />
          {hasOrder ? (
            <>
              <OrderStep a={a} />
              <div style={row}><Go id={id} status="shipped" label="Ürün gönderildi" color="#0e7490" /></div>
            </>
          ) : (
            <>
              <OrderStep a={a} label="Ürün gönder" primary />
              <div style={row}>
                <Go id={id} status="shipped" label="Siparişsiz gönderildi say" title="Ürünü Shopify siparişi açmadan (elden, başka kanaldan) gönderdiysen" />
                <Go id={id} status="applied" label="Onayı geri al" />
              </div>
            </>
          )}
        </Stage>
      );
    case 'shipped':
      return (
        <Stage title="Kargo" hint="takip numarasını gir, kargo e-postasını gönder">
          <OrderStep a={a} />
          <CargoForm a={a} />
          <ApprovalEmail app={a} only={['shipped']} />
          <div style={row}>
            <Go id={id} status="delivered" label="Teslim edildi" color="#0e7490" />
          </div>
        </Stage>
      );
    case 'delivered':
      return (
        <Stage title="İçerik bekleniyor" hint="influencer içeriği gönderince işaretle">
          <Go id={id} status="content_submitted" label="İçerik geldi" color="#7c3aed">
            <input name="content_url" type="url" placeholder="İçerik bağlantısı (Drive, WeTransfer, taslak…) — isteğe bağlı" style={{ ...inp, flex: '1 1 320px' }} />
          </Go>
        </Stage>
      );
    case 'content_submitted':
      return (
        <Stage title="İçerik geldi" hint="onayla ya da revizyon iste" tone="#f5f3ff" border="#ddd6fe">
          {last?.url && <div style={{ fontSize: 13 }}>İçerik: <Link_ href={last.url}>{last.url}</Link_></div>}
          <div style={row}>
            <Go id={id} status="content_approved" label="İçeriği onayla" color="#16a34a" />
            <RevisionBox applicationId={id} campaign={campaign} name={i.full_name || ''} email={i.email || ''} keyConfigured={keyConfigured} />
          </div>
        </Stage>
      );
    case 'revision':
      return (
        <Stage title="Revizyon istendi" hint="düzeltilmiş içerik bekleniyor" tone="#fffbeb" border="#fde68a">
          {last?.feedback && <div style={{ fontSize: 13, whiteSpace: 'pre-wrap', color: '#44403c' }}><b>İstenen:</b> {last.feedback}</div>}
          <Go id={id} status="content_submitted" label="Yeni içerik geldi" color="#7c3aed">
            <input name="content_url" type="url" placeholder="Yeni içerik bağlantısı — isteğe bağlı" style={{ ...inp, flex: '1 1 320px' }} />
          </Go>
          <div style={row}>
            <Go id={id} status="content_approved" label="Revizyonsuz onayla" />
            <RevisionBox applicationId={id} campaign={campaign} name={i.full_name || ''} email={i.email || ''} keyConfigured={keyConfigured} again />
          </div>
        </Stage>
      );
    case 'content_approved':
      return (
        <Stage title="Yayın bekleniyor" hint="influencer paylaşınca yayın bağlantısını gir">
          {last?.url && <div style={{ fontSize: 13 }}>Onaylanan içerik: <Link_ href={last.url}>{last.url}</Link_></div>}
          <Go id={id} status="published" label="Yayınlandı" color="#16a34a">
            <input name="publish_url" type="url" placeholder="Yayın bağlantısı (Instagram / TikTok gönderisi) — isteğe bağlı" style={{ ...inp, flex: '1 1 320px' }} />
          </Go>
        </Stage>
      );
    case 'published':
      return (
        <Stage title="Yayında" tone="#f0fdf4" border="#bbf7d0">
          {last?.publish_url
            ? <div style={{ fontSize: 13 }}>Yayın: <Link_ href={last.publish_url}>{last.publish_url}</Link_></div>
            : (
              <Go id={id} status="published" label="Bağlantıyı kaydet">
                <input name="publish_url" type="url" placeholder="Yayın bağlantısı" style={{ ...inp, flex: '1 1 320px' }} />
              </Go>
            )}
          <div style={row}><Go id={id} status="completed" label="Tamamla" color="#57534e" title="İş birliği bitti (ödeme dahil)" /></div>
        </Stage>
      );
    case 'completed':
      return (
        <Stage title="Tamamlandı" tone="#f0fdf4" border="#bbf7d0">
          {last?.publish_url && <div style={{ fontSize: 13 }}>Yayın: <Link_ href={last.publish_url}>{last.publish_url}</Link_></div>}
        </Stage>
      );
    default:
      return null;
  }
}

// Seviye rozeti + puan; üzerine gelince puanın nereden geldiği yazar.
function LevelBadge({ s }) {
  const l = LEVEL[s.level] || LEVEL.kesifci;
  const why = s.score == null
    ? 'Henüz tamamlanmış iş yok'
    : [`${s.done} iş tamamlandı`, s.avgDays != null && `ürün ulaştıktan sonra ort. ${s.avgDays} günde içerik`, s.revisionRate != null && `revizyon oranı %${s.revisionRate}`, s.cancelled && `${s.cancelled} iş yarım kaldı`].filter(Boolean).join(' · ');
  return (
    <a href="/influencer/seviyeler" className="lvl" style={{ background: l.bg, color: l.color, textDecoration: 'none' }} title={`${why} · seviyeler nasıl belirlenir?`}>
      {l.label}{s.score != null && <span className="lvl-n">{s.score}</span>}
    </a>
  );
}

function Marks({ a, i }) {
  return (
    <span className="marks">
      <form action={toggleFavorite}>
        <input type="hidden" name="influencer_id" value={a.influencer_id} />
        <input type="hidden" name="on" value={i.favorite ? '0' : '1'} />
        <StepSubmit current={false} title={i.favorite ? 'Favorilerden çıkar' : 'Favorilere ekle (kişi tüm projelerde favori olur)'}
          style={{ width: 'auto' }}>
          <span className={i.favorite ? 'mark-btn fav on' : 'mark-btn fav'} aria-label={i.favorite ? 'Favori' : 'Favori değil'}>{i.favorite ? '★' : '☆'}</span>
        </StepSubmit>
      </form>
      <form action={toggleReviewed}>
        <input type="hidden" name="id" value={a.id} />
        <input type="hidden" name="on" value={a.reviewed_at ? '0' : '1'} />
        <StepSubmit current={false} title={a.reviewed_at ? `İncelendi (${tarih(a.reviewed_at)}) · işareti kaldır` : 'İncelendi olarak işaretle'} style={{ width: 'auto' }}>
          <span className={a.reviewed_at ? 'mark-btn seen on' : 'mark-btn seen'}>{a.reviewed_at ? '✓ İncelendi' : 'İncelenmedi'}</span>
        </StepSubmit>
      </form>
    </span>
  );
}

export default function AppCard({ a, last, keyConfigured, messages = [], invoices = [], score = EMPTY_SCORE, aiPick = null }) {
  const i = a.influencers || {};
  const age = ageOf(i.birthday);
  const paid = a.campaigns?.collab_type === 'paid';
  const hasOrder = Boolean(a.shopify_order_id || a.shopify_draft_order_id || a.shopify_order_status === 'creating');
  const due = contentDue(a);
  const laterStage = !['applied', 'waitlist', 'rejected', 'approved', 'shipped', 'cancelled'].includes(a.status);

  return (
    <div className="card" id={`basvuru-${a.id}`} style={{ padding: '14px 16px', scrollMarginTop: 16 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <label className="bulk-pick" title="Toplu işlem için seç">
          <input type="checkbox" value={a.id} data-bulk aria-label={`${i.full_name || 'Başvuru'} seç`} />
        </label>
        {!a.reviewed_at && <span className="new-dot" title="Henüz incelenmedi" aria-hidden />}
        <b style={{ fontSize: 15 }}>{i.full_name || '(adsız)'}</b>
        <LevelBadge s={score} />
        {aiPick && <span className="ai-pick" title={aiPick.reasons?.join('\n') || 'AI kısa listesinde'}>AI önerisi #{aiPick.rank} · uyum {aiPick.fit}</span>}
        {due && <span className={`due due-${dueTone(due)}`} title={`İçerik teslimi: ürün ulaştıktan sonra ${due.days} gün`}>İçerik · {dueLabel(due)}</span>}
        {a.status === 'offered' && <span className="offer-pill">Teklif</span>}
        {score.elite && <span className="elite" title="En az 2 iş, puan 85 ve üzeri">Elit performans</span>}
        {i.worked && <span style={{ fontSize: 11.5, fontWeight: 700, color: '#16a34a' }}>✓ Daha önce çalışıldı</span>}
        <span className="sub" style={{ fontSize: 13 }}>
          {a.campaigns?.title} · {COLLAB[a.campaigns?.collab_type]}{paid && a.fee_amount ? ` ${tl(a.fee_amount)}` : ''} · başvuru {tarih(a.created_at)}
        </span>
        <Marks a={a} i={i} />
      </div>
      <div style={{ display: 'grid', gap: '4px 18px', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', fontSize: 13, margin: '6px 0 10px' }}>
        <span>IG {i.ig_handle || '–'} · {n(i.ig_followers)} takipçi</span>
        <span>TT {i.tt_handle || '–'} · {n(i.tt_followers)} takipçi</span>
        <span>Etkileşim {i.engagement_rate != null ? `%${i.engagement_rate}` : '–'}</span>
        <span>{[i.skin_types, i.hair_types].filter(Boolean).join(' · ') || 'Cilt/saç tipi yok'}</span>
        <span>{[i.city, age != null && `${age} yaş`].filter(Boolean).join(' · ') || 'Şehir/yaş yok'}</span>
        <span style={{ overflowWrap: 'anywhere' }}>{i.email}</span>
        <span>{a.phone_snapshot || i.phone || 'Telefon yok'}</span>
        <span style={{ gridColumn: '1 / -1', color: '#78716c', fontSize: 12.5 }}>Adres: {a.address_snapshot || '–'}</span>
        {a.note && <span style={{ gridColumn: '1 / -1', color: '#44403c' }}>Notu: “{a.note}”</span>}
        {paid && (
          <span style={{ gridColumn: '1 / -1', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <b style={{ fontSize: 12.5 }}>Fatura:</b>
            {invoices.length
              ? invoices.map((v) => (
                <a key={v.id} href={v.url || undefined} target="_blank" rel="noreferrer"
                  style={{ display: 'inline-flex', gap: 6, alignItems: 'center', padding: '2px 8px', borderRadius: 6, border: '1px solid #e7e5e4', color: '#1c1917', textDecoration: 'none', fontSize: 12.5 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: '#fff', background: '#e94235', borderRadius: 3, padding: '1px 4px' }}>PDF</span>
                  {v.name} · {tarih(v.created_at)}
                </a>
              ))
              : <span style={{ color: '#b45309', fontSize: 12.5 }}>Henüz yüklenmedi (influencer portaldaki Başvurularım’dan PDF yükler)</span>}
          </span>
        )}
      </div>

      <ChatBox applicationId={a.id} initial={messages} name={i.full_name || ''} email={i.email || ''}
        keyConfigured={keyConfigured} closed={a.status === 'cancelled'} campaignTitle={a.campaigns?.title} />
      <Pipeline a={a} />
      <StageBody a={a} last={last} keyConfigured={keyConfigured} />
      {/* Sonraki aşamalarda sipariş bilgisi (ya da unutulmuş siparişi açma) */}
      {laterStage && (hasOrder ? <OrderStep a={a} /> : <OrderStep a={a} label="Shopify siparişi aç" />)}

      <details style={{ fontSize: 13 }}>
        <summary style={{ cursor: 'pointer', color: '#57534e', fontWeight: 600 }}>
          Ödeme ve iç not{a.payment_status !== 'none' ? ` · ${PAYMENT[a.payment_status]}` : ''}{a.admin_note ? ' · notu var' : ''}
        </summary>
        <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
          <form action={saveApplicationAdmin} style={row}>
            <input type="hidden" name="id" value={a.id} />
            <select name="payment_status" defaultValue={a.payment_status} style={inp}>
              {Object.entries(PAYMENT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <input name="admin_note" defaultValue={a.admin_note || ''} placeholder="İç not (influencer görmez)" style={{ ...inp, flex: '1 1 260px' }} />
            <SaveButton style={btn} />
          </form>
        </div>
      </details>
    </div>
  );
}
