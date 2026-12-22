import { BRAND } from '../../../lib/brand';
import Link from 'next/link';
import { createClient } from '../../../lib/supabase/server';
import AppCard, { STEPS } from './AppCard';
import { setPortalStatus } from '../portalActions';
import { approveRegistration } from '../approvalActions';
import { APPROVAL_TEMPLATE } from '../approvalEmail';
import { resendConfigured } from '../../../lib/resend';
import { APP_STATUS, tarih } from '../portalLabels';
import { ASAMA_LABEL, statusesFor } from '../stages';
import { setCampaignStatus } from '../portalActions';
import { contentDue } from '../deadline';
import { computeScores, LEVELS } from '../scoring';
import { parseFilters, applyFilters, facets, AGE_BUCKETS, FOLLOWER_BUCKETS, MARKS, SORTS, FILTER_KEYS } from './filters';
import FilterPanel from './FilterPanel';
import BulkBar from './BulkBar';
import AiShortlist from './AiShortlist';

export const dynamic = 'force-dynamic';

const btn = { padding: '6px 12px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: '#1c1917' };
const inp = { padding: '6px 8px', borderRadius: 7, border: '1px solid #e7e5e4', fontSize: 12.5, fontFamily: 'inherit', background: '#fff', minWidth: 0 };
const chip = (on) => ({ padding: '5px 12px', borderRadius: 999, fontSize: 12.5, fontWeight: 600, textDecoration: 'none', border: `1px solid ${on ? '#1c1917' : '#e7e5e4'}`, background: on ? '#1c1917' : '#fff', color: on ? '#fff' : '#44403c' });
const n = (v) => (v == null ? '–' : Number(v).toLocaleString('tr-TR'));

export default async function Basvurular({ searchParams }) {
  const supabase = createClient();
  const f = parseFilters(searchParams || {});
  const { proje, durum, mesaj, gecikme } = f;
  // Bölüm menüsünden gelen aşama filtresi (birden çok durumu kapsar).
  const asama = f.asama;
  const sekme = searchParams?.sekme === 'influencer' ? 'influencer' : 'proje';

  const { data: campaigns } = await supabase.from('campaigns').select('id,title,status,quota,closed_at').order('created_at', { ascending: false });
  const { data: all } = await supabase
    .from('campaign_applications')
    .select('*, campaigns(title,collab_type,quota,products,delivery_days), influencers(id,full_name,email,phone,ig_handle,ig_followers,tt_handle,tt_followers,yt_followers,engagement_rate,worked,skin_types,hair_types,city,district,birthday,favorite)')
    .order('created_at', { ascending: false });
  const { data: pending } = await supabase
    .from('influencers')
    .select('id,full_name,email,phone,address,ig_handle,ig_followers,tt_handle,tt_followers,yt_handle,yt_followers,content_types,skin_types,hair_types,city,message,portal_joined_at,birthday,has_affiliate,experience,prev_brands,wanted_products,collab_model,usage_permission,ads_permission')
    .eq('portal_status', 'pending').order('portal_joined_at', { ascending: false });

  // Son kayıt onayının sonucu (approveRegistration buraya ?onay=<id>&mail=<durum> ile döner).
  let approval = null;
  if (sekme === 'influencer' && Number(searchParams?.onay) > 0) {
    const oid = Number(searchParams.onay);
    const { data: who } = await supabase.from('influencers').select('full_name,email').eq('id', oid).maybeSingle();
    let err = null;
    if (searchParams.mail === 'failed') {
      const { data: l } = await supabase.from('portal_email_log').select('error').eq('influencer_id', oid).eq('template', APPROVAL_TEMPLATE)
        .order('id', { ascending: false }).limit(1).maybeSingle();
      err = l?.error;
    }
    const nm = who?.full_name || 'Kişi';
    approval = {
      sent: [true, `${nm} onaylandı; onay e-postası ${who?.email || ''} adresine gönderildi.`],
      off: [true, `${nm} onaylandı. E-posta gönderilmedi (kutucuk işaretli değildi).`],
      already: [true, `${nm} onaylandı. Onay e-postası bu kişiye daha önce gönderilmiş, tekrar gönderilmedi.`],
      none: [true, `${nm} zaten onaylıydı; değişiklik yapılmadı, e-posta gönderilmedi.`],
      noaddr: [false, `${nm} onaylandı ama geçerli e-posta adresi olmadığı için e-posta gönderilemedi.`],
      nokey: [false, `${nm} onaylandı ama RESEND_API_KEY tanımlı olmadığı için e-posta gönderilemedi.`],
      failed: [false, `${nm} onaylandı ama e-posta gönderilemedi: ${err || 'bilinmeyen hata'}.`],
    }[searchParams.mail] || null;
  }

  const ids = (all || []).map((a) => a.id);
  const { data: dels } = ids.length
    ? await supabase.from('application_deliverables').select('id,application_id,url,publish_url,status,feedback,created_at').in('application_id', ids).order('id', { ascending: true })
    : { data: [] };
  const lastDel = new Map((dels || []).map((d) => [d.application_id, d])); // artan sırada: sonuncusu kalır
  const { data: msgs } = ids.length
    ? await supabase.from('application_messages').select('id,application_id,sender,body,attachments,created_at,read_at').in('application_id', ids).order('id', { ascending: true })
    : { data: [] };
  const msgsByApp = new Map();
  for (const m of msgs || []) {
    if (!msgsByApp.has(m.application_id)) msgsByApp.set(m.application_id, []);
    msgsByApp.get(m.application_id).push(m);
  }
  // Ücretli projelerde influencer'ın yüklediği faturalar (özel depo → 1 saatlik imzalı bağlantı)
  const { data: invs } = ids.length
    ? await supabase.from('application_invoices').select('id,application_id,path,name,size,created_at').in('application_id', ids).order('id', { ascending: true })
    : { data: [] };
  const invUrls = {};
  if (invs?.length) {
    const { data: signed } = await supabase.storage.from('application-files').createSignedUrls(invs.map((v) => v.path), 3600);
    for (const x of signed || []) if (x.signedUrl) invUrls[x.path] = x.signedUrl;
  }
  const invByApp = new Map();
  for (const v of invs || []) {
    if (!invByApp.has(v.application_id)) invByApp.set(v.application_id, []);
    invByApp.get(v.application_id).push({ ...v, url: invUrls[v.path] || null });
  }
  const unreadApps = new Set((msgs || []).filter((m) => m.sender === 'influencer' && !m.read_at).map((m) => m.application_id));
  const keyConfigured = resendConfigured();

  const scores = computeScores(all || [], dels || []);
  const inProject = (all || []).filter((a) => !proje || a.campaign_id === proje);
  const asamaSt = asama ? statusesFor(asama) : null;
  const apps = applyFilters(all || [], f, { scores, unreadApps });
  const fc = facets(all || [], f, { scores, unreadApps });
  const stageCount = (all || []).filter((a) => (!proje || a.campaign_id === proje) && (!durum || a.status === durum) && (!asamaSt || asamaSt.includes(a.status)) && (!mesaj || unreadApps.has(a.id)) && (!gecikme || contentDue(a)?.overdue)).length;
  const options = {
    isaret: MARKS.map(([v, l]) => [v, l, fc.isaret.get(v) || 0]),
    seviye: [...LEVELS.map((l) => [l.key, l.label, fc.seviye.get(l.key) || 0]), ['elit', 'Elit performans', fc.seviye.get('elit') || 0]],
    sehir: fc.sehir.map(([v, c]) => [v, v, c]),
    yas: AGE_BUCKETS.map(([v, l]) => [v, l, fc.yas.get(v) || 0]),
    cilt: fc.cilt.map(([v, c]) => [v, v, c]),
    takipci: FOLLOWER_BUCKETS.map(([v, l]) => [v, l, fc.takipci.get(v) || 0]),
    sirala: SORTS.filter(([v]) => v).map(([v, l]) => [v, l, null]),
  };
  const exportQs = new URLSearchParams();
  for (const k of ['proje', 'durum', 'asama', 'mesaj', 'gecikme', ...FILTER_KEYS]) if (searchParams?.[k]) exportQs.set(k, searchParams[k]);
  const camp = proje ? (campaigns || []).find((c) => c.id === proje) : null;
  const campApproved = camp ? (all || []).filter((a) => a.campaign_id === camp.id && !['applied', 'waitlist', 'rejected', 'cancelled'].includes(a.status)).length : 0;
  // AI kısa listesi: seçili projenin son önerisi (tablo yoksa — migration 0053 öncesi — sessizce boş)
  const { data: aiRows } = camp
    ? await supabase.from('campaign_ai_picks').select('picks,summary,considered,model,created_at').eq('campaign_id', camp.id).order('created_at', { ascending: false }).limit(1)
    : { data: null };
  const aiLatest = aiRows?.[0] || null;
  const aiByApp = new Map((aiLatest?.picks || []).map((p) => [p.application_id, p]));
  const people = {};
  if (camp) for (const a of inProject) people[a.id] = { name: a.influencers?.full_name || null, handle: a.influencers?.ig_handle || a.influencers?.tt_handle || null, status: a.status, statusLabel: APP_STATUS[a.status] || a.status };
  const pendingCount = camp ? inProject.filter((a) => ['applied', 'waitlist'].includes(a.status)).length : 0;
  const lateCount = inProject.filter((a) => contentDue(a)?.overdue).length;
  const byStatus = {};
  for (const a of inProject) byStatus[a.status] = (byStatus[a.status] || 0) + 1;
  const waiting = (all || []).filter((a) => a.status === 'applied').length;
  const q = (p) => {
    const s = new URLSearchParams();
    const v = { proje, durum, asama, mesaj, gecikme, ...p };
    for (const k of FILTER_KEYS) if (searchParams?.[k] && !(k in p)) s.set(k, searchParams[k]);
    if (v.proje) s.set('proje', v.proje);
    if (v.durum) s.set('durum', v.durum);
    if (v.asama) s.set('asama', v.asama);
    if (v.mesaj) s.set('mesaj', '1');
    if (v.gecikme) s.set('gecikme', '1');
    const str = s.toString();
    return `/influencer/basvurular${str ? `?${str}` : ''}`;
  };

  return (
    <>
      <h1 className="h1" style={{ marginBottom: 10 }}>Proje başvuruları</h1>
      <div role="tablist" aria-label="Başvuru türü" style={{ display: 'flex', gap: 0, borderBottom: '1px solid #e7e5e4', margin: '4px 0 14px' }}>
        {[['proje', 'Proje başvuruları', waiting], ['influencer', 'Influencer başvuruları', pending?.length || 0]].map(([k, label, badge]) => {
          const on = sekme === k;
          return (
            <Link key={k} role="tab" aria-selected={on} href={k === 'proje' ? '/influencer/basvurular' : '/influencer/basvurular?sekme=influencer'}
              style={{ padding: '9px 14px', marginBottom: -1, fontSize: 14, fontWeight: on ? 700 : 500, textDecoration: 'none', color: on ? '#1c1917' : '#78716c', borderBottom: `2px solid ${on ? '#1c1917' : 'transparent'}` }}>
              {label}
              {badge > 0 && <span style={{ marginLeft: 6, padding: '1px 7px', borderRadius: 999, fontSize: 11.5, background: '#dc2626', color: '#fff' }}>{badge}</span>}
            </Link>
          );
        })}
      </div>

      {approval && (
        <div className="card" role="status" style={approval[0] ? { background: '#f0fdf4', borderColor: '#bbf7d0' } : { background: '#fef2f2', borderColor: '#fecaca' }}>
          <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600 }}>{approval[1]}</p>
        </div>
      )}
      {sekme === 'influencer' && (pending?.length ? (
        <div className="card">
          <b style={{ fontSize: 14 }}>Onay bekleyen influencer kayıtları ({pending.length})</b>
          <p className="sub" style={{ margin: '2px 0 10px', fontSize: 13 }}>
            Portaldan kendi kaydolan, listede olmayan kişiler. Onaylayana kadar hiçbir proje göremezler.
            “E-postayla haber ver” işaretliyse onayla birlikte kişiye bir kez onay e-postası gider. <Link href="/influencer/onay-epostasi">E-postayı önizle</Link>
          </p>
          {pending.map((p) => (
            <div key={p.id} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', padding: '8px 0', borderTop: '1px solid #e7e5e4' }}>
              <div style={{ flex: '1 1 260px', minWidth: 0, fontSize: 13 }}>
                <b>{p.full_name}</b> · {p.email}
                <div style={{ color: '#57534e' }}>
                  {[p.ig_handle && `IG ${p.ig_handle}${p.ig_followers != null ? ` (${n(p.ig_followers)})` : ''}`,
                    p.tt_handle && `TT ${p.tt_handle}${p.tt_followers != null ? ` (${n(p.tt_followers)})` : ''}`,
                    p.yt_handle && `YT ${p.yt_handle}${p.yt_followers != null ? ` (${n(p.yt_followers)})` : ''}`,
                    p.phone, p.city].filter(Boolean).join(' · ') || 'Hesap bilgisi girilmemiş'}
                </div>
                <div style={{ color: '#57534e' }}>
                  {[p.collab_model && (/barter/i.test(p.collab_model) ? (/ücretli/i.test(p.collab_model) ? 'Barter + ücretli' : 'Barter') : 'Ücretli'),
                    p.content_types, p.experience != null && `${p.experience} günde paylaşım`,
                    p.has_affiliate != null && `Affiliate: ${p.has_affiliate ? 'var' : 'yok'}`,
                    p.skin_types, p.hair_types].filter(Boolean).join(' · ')}
                </div>
                <div style={{ color: '#57534e' }}>
                  {[p.wanted_products && `İstediği ürünler: ${p.wanted_products}`, p.prev_brands && `Önceki markalar: ${p.prev_brands}`,
                    p.usage_permission && `Kullanım izni: ${p.usage_permission}`, p.ads_permission && `Reklam izni: ${p.ads_permission}`,
                    p.birthday && `Doğum: ${tarih(p.birthday)}`, p.address && `Adres: ${p.address}`].filter(Boolean).join(' · ')}
                </div>
                {p.message && <div style={{ color: '#78716c' }}>“{p.message}”</div>}
              </div>
              <form action={approveRegistration} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <input type="hidden" name="id" value={p.id} />
                <label style={{ display: 'flex', gap: 5, alignItems: 'center', fontSize: 12.5, color: '#44403c' }}>
                  <input type="checkbox" name="notify" value="1" defaultChecked /> E-postayla haber ver
                </label>
                <button style={{ ...btn, background: '#16a34a', borderColor: '#16a34a', color: '#fff' }}>Onayla</button>
              </form>
              <form action={setPortalStatus}>
                <input type="hidden" name="id" value={p.id} /><input type="hidden" name="status" value="blocked" />
                <button style={btn}>Engelle</button>
              </form>
            </div>
          ))}
        </div>
      ) : (
        <div className="card"><p className="sub" style={{ margin: 0 }}>Onay bekleyen influencer başvurusu yok. Portaldan kendi kaydolan, listede olmayan kişiler burada görünür; onaylayana kadar hiçbir proje göremezler.</p></div>
      ))}
      {sekme === 'proje' && (
        <>
      <p className="sub" style={{ marginBottom: 14 }}>
        Her kartta tek hat aşama şeridi ve o aşamanın işi var. Durum değiştirmek e-posta göndermez; e-postalar her aşamada önizleyip onaylayınca gider. “Ürün gönder” Shopify’da sipariş açar.
      </p>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
        <Link href={q({ proje: null })} style={chip(!proje)}>Tüm projeler</Link>
        {(campaigns || []).map((c) => <Link key={c.id} href={q({ proje: c.id })} style={chip(proje === c.id)}>{c.title}</Link>)}
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
        {asama && (
          <Link href={q({ asama: null })} style={{ ...chip(true), background: '#2563eb', borderColor: '#2563eb' }} title="Aşama filtresini kaldır">
            {ASAMA_LABEL[asama]} ({stageCount}) ✕
          </Link>
        )}
        <Link href={q({ durum: null, asama: null, mesaj: false, gecikme: false })} style={chip(!durum && !mesaj && !asama && !gecikme)}>Hepsi ({inProject.length})</Link>
        {lateCount > 0 && (
          <Link href={q({ durum: null, gecikme: !gecikme })} style={{ ...chip(gecikme), ...(gecikme ? { background: '#b91c1c', borderColor: '#b91c1c' } : { color: '#b91c1c', borderColor: '#fca5a5' }) }}>
            İçerik teslimi gecikti ({lateCount})
          </Link>
        )}
        {unreadApps.size > 0 && (
          <Link href={q({ durum: null, mesaj: !mesaj })} style={{ ...chip(mesaj), ...(mesaj ? { background: '#b91c1c', borderColor: '#b91c1c' } : { color: '#b91c1c', borderColor: '#fca5a5' }) }}>
            💬 Yeni mesaj ({inProject.filter((a) => unreadApps.has(a.id)).length})
          </Link>
        )}
        {['offered', ...STEPS.map(([s]) => s), 'revision', 'waitlist', 'rejected', 'cancelled'].filter((s) => byStatus[s]).map((s) => (
          <Link key={s} href={q({ durum: s, asama: null, mesaj: false, gecikme: false })} style={chip(durum === s)}>{APP_STATUS[s]} ({byStatus[s]})</Link>
        ))}
      </div>

      {camp && (
        <div className={camp.status === 'open' ? 'camp-bar open' : 'camp-bar'}>
          <span>
            <b>{camp.status === 'open' ? 'Başvurular açık' : camp.status === 'closed' ? 'Başvurular kapalı' : 'Taslak (portalda görünmüyor)'}</b>
            {' · '}seçilen {campApproved}{camp.quota ? ` / ${camp.quota} kişi` : ' kişi'}
            {camp.quota && campApproved >= camp.quota && camp.status === 'open' ? ' · kota doldu, başvuruları kapatabilirsin' : ''}
          </span>
          {camp.status !== 'draft' && (
            <form action={setCampaignStatus}>
              <input type="hidden" name="id" value={camp.id} />
              <input type="hidden" name="status" value={camp.status === 'open' ? 'closed' : 'open'} />
              <button style={btn}>{camp.status === 'open' ? 'Başvuruları kapat' : 'Başvuruları yeniden aç'}</button>
            </form>
          )}
        </div>
      )}

      {BRAND.ai && camp && <AiShortlist key={camp.id} campaignId={camp.id} initial={aiLatest} people={people} pendingCount={pendingCount} />}

      <FilterPanel options={options} total={stageCount} shown={apps.length} exportHref={`/influencer/basvurular/excel${exportQs.toString() ? `?${exportQs}` : ''}`} />

      {!apps.length && <div className="card"><p className="sub" style={{ margin: 0 }}>Bu filtrede başvuru yok.</p></div>}
      {apps.length > 0 && <BulkBar total={apps.length} />}

      {apps.map((a) => <AppCard key={a.id} a={a} score={scores.get(a.influencer_id)} aiPick={aiByApp.get(a.id) || null} last={lastDel.get(a.id) || null} keyConfigured={keyConfigured} messages={msgsByApp.get(a.id) || []} invoices={invByApp.get(a.id) || []} />)}
        </>
      )}
    </>
  );
}
