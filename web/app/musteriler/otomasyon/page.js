import { createClient } from '../../../lib/supabase/server';
import { num } from '../../../lib/ui';
import SaveButton from '../../SaveButton';
import { saveProductCycle, saveLcSettings, skipQueueItem, postponeQueueItem } from './actions';

export const dynamic = 'force-dynamic';

const FLOW = { replenish_1: '1. hatırlatma', replenish_2: '2. hatırlatma', second_order: 'İkinci sipariş', winback: 'Win-back' };
const TAG = { replenish_1: 'lc-replenish-1', replenish_2: 'lc-replenish-2', second_order: 'lc-second-order', winback: 'lc-winback' };
const SRC = { manuel: 'elle', web: 'web verisi', trendyol: 'Trendyol', birlesik: 'web+TY', varsayilan: 'varsayılan' };
const STATUS = {
  planned: ['Planlandı', '#2563eb', '#eff6ff'], no_consent: ['Onay yok', '#a8a29e', '#f5f5f4'],
  suppressed: ['Beklemede', '#d97706', '#fffbeb'], holdout: ['Kontrol grubu', '#0891b2', '#ecfeff'],
  skipped: ['Atlandı', '#78716c', '#f5f5f4'], failed: ['Hata', '#dc2626', '#fef2f2'],
  sent: ['Gönderildi', '#16a34a', '#f0fdf4'], converted: ['Dönüştü', '#7c3aed', '#f5f3ff'],
};
const WINDOW = 30; // dönüşüm penceresi (gün)
const dfmt = (s) => { const d = new Date(s); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`; };
const ago = (s) => { if (!s) return 'hiç'; const h = Math.round((Date.now() - new Date(s)) / 3600000); return h < 24 ? `${h} saat önce` : `${Math.round(h / 24)} gün önce`; };
const pct = (a, b) => (b ? `%${((a / b) * 100).toFixed(1)}` : '—');
const parse = (v) => { try { return v ? JSON.parse(v) : null; } catch { return null; } };
const inp = { width: 54, padding: '4px 6px', border: '1px solid #e7e5e4', borderRadius: 6, fontSize: 13 };
const th = { fontWeight: 400, padding: '4px 0' };
const miniBtn = { fontSize: 11.5, padding: '2px 8px', border: '1px solid #e7e5e4', borderRadius: 6, background: '#fff', cursor: 'pointer' };

function Badge({ s }) {
  const [lbl, col, bg] = STATUS[s] || [s, '#57534e', '#f5f5f4'];
  return <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: bg, color: col, whiteSpace: 'nowrap' }}>{lbl}</span>;
}

export default async function Otomasyon() {
  const supabase = createClient();
  const today = new Date().toISOString().slice(0, 10);
  const in14 = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const back120 = new Date(Date.now() - 120 * 86400000).toISOString().slice(0, 10);

  const [{ data: st }, { data: prods }, { data: q }, { data: metas }, custAll, custSub, { data: res }, { data: msgs }] = await Promise.all([
    supabase.from('lc_settings').select('*').limit(1),
    supabase.from('lc_product_cycles').select('*').order('buyers', { ascending: false }).limit(400),
    supabase.from('lc_queue').select('id,customer_id,product_id,flow,due_date,discount_pct,status,reason,postponed_from')
      .in('status', ['planned', 'no_consent', 'suppressed', 'failed']).lte('due_date', in14)
      .order('due_date').limit(2000),
    supabase.from('app_meta').select('key,value')
      .in('key', ['lc_synced_at', 'lc_ty_intervals_at', 'lc_sender_status', 'lc_send_last', 'lc_send_preview']),
    supabase.from('lc_customers').select('customer_id', { count: 'exact', head: true }),
    supabase.from('lc_customers').select('customer_id', { count: 'exact', head: true }).eq('email_consent', 'SUBSCRIBED'),
    supabase.from('lc_queue').select('flow,status,due_date,sent_at,converted_at,converted_order')
      .in('status', ['sent', 'converted', 'holdout']).gte('due_date', back120).lte('due_date', today).limit(5000),
    supabase.from('lc_messages').select('id,customer_id,product_id,flow,tag,discount_code,status,error,created_at,untagged_at')
      .order('created_at', { ascending: false }).limit(30),
  ]);
  const s = (st && st[0]) || { auto_send: false, daily_cap: 150, min_gap_days: 7, holdout_pct: 10, winback_enabled: false,
    second_order_enabled: false, second_order_days: 14, code_days: 14, pilot_emails: null };
  const m = Object.fromEntries((metas || []).map((x) => [x.key, x.value]));
  const sender = parse(m.lc_sender_status);
  const last = parse(m.lc_send_last);
  const preview = parse(m.lc_send_preview);
  const products = prods || [];
  const pmap = Object.fromEntries(products.map((p) => [p.product_id, p]));
  const queue = q || [];

  const planned = queue.filter((x) => x.status === 'planned');
  const dueNow = planned.filter((x) => x.due_date <= today);
  const due7 = planned.filter((x) => x.due_date <= new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)).length;
  const noConsent = queue.filter((x) => x.status === 'no_consent').length;
  const failed = queue.filter((x) => x.status === 'failed');
  const enabledCnt = products.filter((p) => p.enabled).length;
  const connected = sender && !(sender.missing || []).length && !sender.error;

  // müşteri adları (takvim + kayıt)
  const ids = [...new Set([...planned.slice(0, 120), ...failed.slice(0, 20), ...(msgs || [])].map((x) => x.customer_id))];
  const { data: cs } = ids.length
    ? await supabase.from('lc_customers').select('customer_id,name,email').in('customer_id', ids)
    : { data: [] };
  const cmap = Object.fromEntries((cs || []).map((c) => [c.customer_id, c]));

  const perProd = {};
  for (const x of planned) perProd[x.product_id] = (perProd[x.product_id] || 0) + 1;

  // Faz 3: etki — gönderilen vs kontrol grubu, 30 gün içinde sipariş
  const eff = {};
  for (const r of res || []) {
    const f = (eff[r.flow] ||= { sent: 0, sentConv: 0, hold: 0, holdConv: 0, orders: new Set() });
    const start = new Date(r.status === 'holdout' ? r.due_date : (r.sent_at || r.due_date));
    const conv = r.converted_at && (new Date(r.converted_at) - start) / 86400000 <= WINDOW && new Date(r.converted_at) >= start;
    if (r.status === 'holdout') { f.hold += 1; if (conv) f.holdConv += 1; } else {
      f.sent += 1; if (conv) { f.sentConv += 1; if (r.converted_order) f.orders.add(r.converted_order); }
    }
  }
  const convOrders = [...new Set(Object.values(eff).flatMap((f) => [...f.orders]))];
  const { data: ol } = convOrders.length
    ? await supabase.from('lc_order_lines').select('order_name,quantity,unit_price').in('order_name', convOrders.slice(0, 500))
    : { data: [] };
  const rev = {};
  for (const l of ol || []) rev[l.order_name] = (rev[l.order_name] || 0) + Number(l.unit_price || 0) * Number(l.quantity || 1);

  const modeLabel = !s.auto_send ? 'Kuru çalışma (genel anahtar kapalı)'
    : !connected ? 'Kuru çalışma (gönderici bağlı değil)'
    : s.pilot_emails ? 'Pilot: yalnız listedeki e-postalara' : 'Otomatik gönderim AÇIK';
  const modeColor = s.auto_send && connected ? '#16a34a' : '#d97706';

  return (
    <>
      <h1 className="h1">Otomatik hatırlatma (yaşam döngüsü)</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        Her ürünün gerçek tekrar alım süresine göre &quot;ürünün bitiyor&quot; hatırlatması. Yalnız web (Shopify) müşterileri, yalnız pazarlama onayı olanlar.
        Son senkron: <b>{ago(m.lc_synced_at)}</b> · Trendyol döngü katkısı: {ago(m.lc_ty_intervals_at)} · Gönderim her gün 10:00.
      </p>

      <div className="card" style={{ padding: '12px 16px', borderColor: connected ? '#bbf7d0' : '#fde68a', background: connected ? '#f0fdf4' : '#fffbeb' }}>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center', fontSize: 13.5 }}>
          <span>Durum: <b style={{ color: modeColor }}>{modeLabel}</b></span>
          <span>Gönderici (Shopify Messaging): {connected
            ? <b style={{ color: '#16a34a' }}>bağlı</b>
            : <b style={{ color: '#d97706' }}>bağlı değil{sender?.missing?.length ? ` — eksik yetki: ${sender.missing.join(', ')}` : sender?.error ? ` — ${sender.error}` : ''}</b>}
          </span>
          {sender && <span style={{ color: '#57534e' }}>İndirim kodu: {sender.discounts ? 'üretilebilir' : 'write_discounts yok'}</span>}
          {last && <span style={{ color: '#57534e' }}>Son çalışma {ago(last.at)} ({last.mode === 'apply' ? 'gerçek' : 'kuru'}): aday {last.candidates}, seçilen {last.chosen}
            {last.result && Object.keys(last.result).length ? ` · ${Object.entries(last.result).map(([k, v]) => `${STATUS[k]?.[0] || k} ${v}`).join(', ')}` : ''}</span>}
        </div>
        {!connected && (
          <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#92400e' }}>
            Gönderim için saticipanel-sync uygulamasına <b>read_customers, write_customers</b> (indirimli hatırlatma için <b>write_discounts</b>) yetkisi
            mağaza sahibi hesabıyla onaylanmalı. Onaylanana kadar sistem her gün kuru çalışır, Shopify&apos;a hiçbir şey yazmaz.
          </p>
        )}
      </div>

      <div className="metrics">
        <div className="mc"><p className="l">Web müşterisi</p><p className="v">{num(custAll.count)}</p></div>
        <div className="mc"><p className="l">E-posta onaylı</p><p className="v">{num(custSub.count)}</p></div>
        <div className="mc"><p className="l">Bugün gidecek</p><p className="v" style={{ color: '#16a34a' }}>{num(preview?.items?.length ?? dueNow.length)}</p></div>
        <div className="mc"><p className="l">7 gün içinde</p><p className="v" style={{ color: '#2563eb' }}>{num(due7)}</p></div>
        <div className="mc"><p className="l">Açık ürün</p><p className="v">{enabledCnt} / {products.length}</p></div>
      </div>

      <div className="card">
        <h2>Genel ayarlar</h2>
        <form action={saveLcSettings} style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center', fontSize: 13.5 }}>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input type="checkbox" name="auto_send" defaultChecked={s.auto_send} /> <b>Otomatik gönderim açık</b>
          </label>
          <label>Günlük tavan <input name="daily_cap" type="number" min="0" max="5000" defaultValue={s.daily_cap} style={{ ...inp, width: 70 }} /></label>
          <label>Kişi başı en az <input name="min_gap_days" type="number" min="1" max="60" defaultValue={s.min_gap_days} style={inp} /> gün arayla</label>
          <label>Kontrol grubu % <input name="holdout_pct" type="number" min="0" max="50" defaultValue={s.holdout_pct} style={inp} /></label>
          <label>İndirim kodu <input name="code_days" type="number" min="3" max="60" defaultValue={s.code_days ?? 14} style={inp} /> gün geçerli</label>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input type="checkbox" name="second_order_enabled" defaultChecked={s.second_order_enabled} /> İkinci sipariş önerisi
            (ilk siparişten <input name="second_order_days" type="number" min="5" max="60" defaultValue={s.second_order_days ?? 14} style={{ ...inp, width: 44 }} /> gün sonra)
          </label>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input type="checkbox" name="winback_enabled" defaultChecked={s.winback_enabled} /> Win-back (döngünün 2 katı)
          </label>
          <label style={{ flexBasis: '100%' }}>Pilot e-postaları{' '}
            <input name="pilot_emails" defaultValue={s.pilot_emails || ''} placeholder="boş = herkes · dolu = yalnız bunlar (virgülle)"
              style={{ ...inp, width: 'min(520px, 100%)' }} />
          </label>
          <SaveButton />
        </form>
        <p className="sub" style={{ margin: '10px 0 0' }}>
          Kontrol grubundaki müşterilere mesaj gitmez; hatırlatmanın gerçek etkisi bu grupla kıyaslanır. Aynı gün kişi başı tek mesaj gider
          (öncelik: 2. hatırlatma &gt; 1. hatırlatma &gt; ikinci sipariş &gt; win-back). İlk açılışta pilot listesine kendi e-postanızı yazın.
        </p>
      </div>

      <div className="card">
        <h2>Bugün gidecekler {preview?.at && <span style={{ fontSize: 12, fontWeight: 400, color: '#a8a29e' }}>· hesap {ago(preview.at)}</span>}</h2>
        <p className="sub" style={{ marginTop: 0 }}>
          Son kuru/gerçek çalışmanın seçtiği liste (tavan, kişi başı aralık, pilot ve öncelik kuralları uygulanmış).
          {last?.held && Object.keys(last.held).length ? ` Bekletilen: ${Object.entries(last.held).map(([k, v]) => `${k} ${v}`).join(', ')}.` : ''}
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={th}>Müşteri</th><th style={th}>Ürün</th><th style={th}>Adım</th><th style={{ ...th, textAlign: 'right' }}>İndirim</th>
            </tr></thead>
            <tbody>
              {(preview?.items || []).slice(0, 60).map((x, i) => (
                <tr key={i} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '7px 0' }}>{x.customer || '—'} <span style={{ fontSize: 11.5, color: '#a8a29e' }}>{x.email}</span></td>
                  <td style={{ maxWidth: 240 }}>{x.product || '—'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{FLOW[x.flow] || x.flow}</td>
                  <td style={{ textAlign: 'right' }}>{x.discount ? `%${x.discount}` : '—'}</td>
                </tr>
              ))}
              {!(preview?.items || []).length && (
                <tr><td colSpan={4} style={{ padding: 12, color: '#a8a29e' }}>Bugün gidecek hatırlatma yok.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2>Etki (son 120 gün, {WINDOW} gün içinde sipariş)</h2>
        <p className="sub" style={{ marginTop: 0 }}>
          Mesaj alan grup ile kontrol grubunun aynı süre içindeki tekrar sipariş oranı. Fark = hatırlatmanın gerçek katkısı.
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={th}>Flow</th><th style={{ ...th, textAlign: 'right' }}>Gönderilen</th><th style={{ ...th, textAlign: 'right' }}>Sipariş</th>
              <th style={{ ...th, textAlign: 'right' }}>Oran</th><th style={{ ...th, textAlign: 'right' }}>Kontrol</th>
              <th style={{ ...th, textAlign: 'right' }}>Kontrol oranı</th><th style={{ ...th, textAlign: 'right' }}>Fark</th>
              <th style={{ ...th, textAlign: 'right' }}>Ciro</th>
            </tr></thead>
            <tbody>
              {Object.keys(FLOW).filter((f) => eff[f]).map((f) => {
                const e = eff[f];
                const a = e.sent ? e.sentConv / e.sent : null; const b = e.hold ? e.holdConv / e.hold : null;
                const ciro = [...e.orders].reduce((t, o) => t + (rev[o] || 0), 0);
                return (
                  <tr key={f} style={{ borderTop: '1px solid #f5f5f4' }}>
                    <td style={{ padding: '7px 0' }}>{FLOW[f]}</td>
                    <td style={{ textAlign: 'right' }}>{num(e.sent)}</td><td style={{ textAlign: 'right' }}>{num(e.sentConv)}</td>
                    <td style={{ textAlign: 'right' }}><b>{pct(e.sentConv, e.sent)}</b></td>
                    <td style={{ textAlign: 'right' }}>{num(e.hold)}</td><td style={{ textAlign: 'right' }}>{pct(e.holdConv, e.hold)}</td>
                    <td style={{ textAlign: 'right', color: a != null && b != null ? (a >= b ? '#16a34a' : '#dc2626') : undefined }}>
                      {a != null && b != null ? `${a >= b ? '+' : ''}${((a - b) * 100).toFixed(1)} puan` : '—'}</td>
                    <td style={{ textAlign: 'right' }}>{ciro ? `${num(Math.round(ciro))} TL` : '—'}</td>
                  </tr>
                );
              })}
              {!Object.keys(eff).length && (
                <tr><td colSpan={8} style={{ padding: 12, color: '#a8a29e' }}>Henüz gönderim yok. İlk gönderimden ~{WINDOW} gün sonra anlamlı sonuç çıkar.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2>Ürün bazlı ayarlar</h2>
        <p className="sub" style={{ marginTop: 0 }}>
          Döngü: aynı müşterinin aynı ürünü yeniden alma süresinin medyanı (adete bölünmüş). 1. hatırlatma = son alım + döngü × adet − &quot;önce&quot; günü.
          İndirim en fazla %40; kişiye özel, tek kullanımlık, yalnız o üründe geçerli kod üretilir. &quot;Sonra&quot;: ilk siparişten sonra en sık alınan ürün (ikinci sipariş önerisi).
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={th}>Ürün</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Alan / tekrar</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Web</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>TY</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>Döngü</th>
              <th style={{ fontWeight: 400, textAlign: 'right' }}>14 gün</th>
              <th style={{ fontWeight: 400 }}>Sonra</th>
              <th style={{ fontWeight: 400 }}>Ayar</th>
            </tr></thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.product_id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '8px 8px 8px 0', maxWidth: 240 }}>{p.product_title}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{num(p.buyers)} / {num(p.repeat_buyers)}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap', color: '#57534e' }}>{p.web_median_days ? `${p.web_median_days}g (${p.web_pairs})` : '—'}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap', color: '#57534e' }}>{p.ty_median_days ? `${p.ty_median_days}g (${p.ty_pairs})` : '—'}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}><b>{p.cycle_days}g</b> <span style={{ fontSize: 11, color: '#a8a29e' }}>{SRC[p.cycle_source] || p.cycle_source}</span></td>
                  <td style={{ textAlign: 'right' }}>{perProd[p.product_id] || '—'}</td>
                  <td style={{ fontSize: 12, color: '#57534e', maxWidth: 160 }}>{p.next_product_title ? `${p.next_product_title} (${p.next_pairs})` : '—'}</td>
                  <td style={{ padding: '6px 0 6px 12px' }}>
                    <form action={saveProductCycle} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 12.5 }}>
                      <input type="hidden" name="product_id" value={p.product_id} />
                      <label style={{ display: 'flex', gap: 4, alignItems: 'center' }}><input type="checkbox" name="enabled" defaultChecked={p.enabled} /> Açık</label>
                      <label>Elle gün <input name="manual_days" type="number" min="5" max="365" placeholder="—" defaultValue={p.manual_days ?? ''} style={inp} /></label>
                      <label>Önce <input name="lead_days" type="number" min="0" max="30" defaultValue={p.lead_days} style={{ ...inp, width: 44 }} /></label>
                      <label>2. adım +<input name="step2_after_days" type="number" min="2" max="30" defaultValue={p.step2_after_days} style={{ ...inp, width: 44 }} /></label>
                      <label>İndirim % <input name="discount_pct" type="number" min="0" max="40" defaultValue={Number(p.discount_pct)} style={{ ...inp, width: 44 }} /></label>
                      <select name="discount_step" defaultValue={String(p.discount_step)} style={{ ...inp, width: 'auto' }}>
                        <option value="1">1. adımda</option><option value="2">2. adımda</option>
                      </select>
                      <SaveButton />
                    </form>
                  </td>
                </tr>
              ))}
              {!products.length && (
                <tr><td colSpan={8} style={{ padding: 12, color: '#a8a29e' }}>Henüz veri yok — sync-lifecycle iş akışı Shopify müşteri yetkisiyle ilk kez çalışınca dolar.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2>Takvim: önümüzdeki 14 gün</h2>
        <p className="sub" style={{ marginTop: 0 }}>
          Planlanan {num(planned.length)} · onayı olmadığı için gitmeyecek {num(noConsent)}{failed.length ? ` · hatalı ${failed.length}` : ''}.
          Atlanan hatırlatma bir daha planlanmaz; ertelenen tarih senkronda korunur.
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={th}>Tarih</th><th style={th}>Müşteri</th><th style={th}>Ürün</th><th style={th}>Adım</th>
              <th style={{ ...th, textAlign: 'right' }}>İndirim</th><th style={th}>Durum</th><th style={th}></th>
            </tr></thead>
            <tbody>
              {[...failed.slice(0, 20), ...planned.slice(0, 120)].map((x) => {
                const c = cmap[x.customer_id] || {};
                return (
                  <tr key={x.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                    <td style={{ padding: '7px 0', whiteSpace: 'nowrap', color: x.due_date < today ? '#dc2626' : undefined }}>
                      {dfmt(x.due_date)}{x.postponed_from && <span title={`ilk tarih ${dfmt(x.postponed_from)}`} style={{ fontSize: 11, color: '#a8a29e' }}> ↻</span>}
                    </td>
                    <td>{c.name || '—'} <span style={{ fontSize: 11.5, color: '#a8a29e' }}>{c.email}</span></td>
                    <td style={{ maxWidth: 220 }}>{pmap[x.product_id]?.product_title || '—'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{FLOW[x.flow]}</td>
                    <td style={{ textAlign: 'right' }}>{Number(x.discount_pct) ? `%${Number(x.discount_pct)}` : '—'}</td>
                    <td title={x.reason || ''}><Badge s={x.status} /></td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <form action={postponeQueueItem} style={{ display: 'inline' }}>
                        <input type="hidden" name="id" value={x.id} /><input type="hidden" name="days" value="7" />
                        <button style={miniBtn}>+7 gün</button>
                      </form>{' '}
                      <form action={skipQueueItem} style={{ display: 'inline' }}>
                        <input type="hidden" name="id" value={x.id} />
                        <button style={{ ...miniBtn, color: '#dc2626' }}>Atla</button>
                      </form>
                    </td>
                  </tr>
                );
              })}
              {!planned.length && !failed.length && (
                <tr><td colSpan={7} style={{ padding: 12, color: '#a8a29e' }}>Planlanan hatırlatma yok. Ürünleri yukarıdan açın; bir sonraki senkronda kuyruk dolar.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2>Gönderim kaydı (son 30)</h2>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead><tr style={{ color: '#a8a29e', textAlign: 'left' }}>
              <th style={th}>Zaman</th><th style={th}>Müşteri</th><th style={th}>Ürün</th><th style={th}>Etiket</th><th style={th}>Kod</th><th style={th}>Durum</th>
            </tr></thead>
            <tbody>
              {(msgs || []).map((x) => (
                <tr key={x.id} style={{ borderTop: '1px solid #f5f5f4' }}>
                  <td style={{ padding: '7px 0', whiteSpace: 'nowrap' }}>{dfmt(x.created_at)}</td>
                  <td>{cmap[x.customer_id]?.name || '—'} <span style={{ fontSize: 11.5, color: '#a8a29e' }}>{cmap[x.customer_id]?.email}</span></td>
                  <td style={{ maxWidth: 220 }}>{pmap[x.product_id]?.product_title || '—'}</td>
                  <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{x.tag}{x.untagged_at ? ' (kaldırıldı)' : ''}</td>
                  <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{x.discount_code || '—'}</td>
                  <td title={x.error || ''}><Badge s={x.status === 'tagged' ? 'sent' : 'failed'} /></td>
                </tr>
              ))}
              {!(msgs || []).length && (
                <tr><td colSpan={6} style={{ padding: 12, color: '#a8a29e' }}>Henüz gönderim yok.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <details className="card">
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Shopify Messaging kurulumu (bir kerelik)</summary>
        <div style={{ fontSize: 13.5, lineHeight: 1.6, marginTop: 10 }}>
          <p style={{ margin: '0 0 8px' }}>
            Panel her hatırlatmada müşteriye bir etiket ekler ve <code>lifecycle</code> metafield&apos;larını doldurur. E-postayı Shopify gönderir.
            Her flow için Shopify Flow&apos;da bir otomasyon kurun: <b>Tetik: Customer tags added</b> → <b>Koşul: eklenen etiket = …</b> → <b>Send marketing email</b>.
          </p>
          <table style={{ marginBottom: 10 }}>
            <tbody>
              {Object.entries(TAG).map(([f, t]) => (
                <tr key={f}><td style={{ paddingRight: 16 }}>{FLOW[f]}</td><td style={{ fontFamily: 'monospace', fontSize: 12.5 }}>{t}</td></tr>
              ))}
            </tbody>
          </table>
          <p style={{ margin: '0 0 6px' }}>E-posta şablonunda kullanılacak alanlar (boş olanlar &quot;-&quot; gelir):</p>
          <pre style={{ background: '#fafaf9', border: '1px solid #e7e5e4', borderRadius: 8, padding: 10, fontSize: 12, whiteSpace: 'pre-wrap' }}>{`{{ customer.metafields.lifecycle.product_title }}   ürün adı
{{ customer.metafields.lifecycle.product_image }}   ürün görseli (URL)
{{ customer.metafields.lifecycle.product_url }}     ürün sayfası (UTM'li)
{{ customer.metafields.lifecycle.cart_url }}        tek tıkla sepete ekle (kod varsa uygulanmış)
{{ customer.metafields.lifecycle.discount_code }}   kişiye özel kod
{{ customer.metafields.lifecycle.discount_pct }}    indirim yüzdesi
{{ customer.metafields.lifecycle.discount_expires }} kodun son günü

{% if customer.metafields.lifecycle.discount_code != "-" %}
  Sana özel %{{ customer.metafields.lifecycle.discount_pct }} kodu: {{ customer.metafields.lifecycle.discount_code }}
{% endif %}`}</pre>
          <p style={{ margin: 0, color: '#78716c' }}>
            Pilot adımı: önce tek test — <code>gh workflow run lifecycle-send.yml -f mod=test -f test_email=SİZİN@E-POSTA -f flow=replenish_2</code> — gelen e-postada ürün adı ve kodun doğru çıktığını,
            2 gün sonra etiketin kaldırıldığını kontrol edin. Sonra pilot listesiyle (gerçek müşteriler, sınırlı) genel anahtarı açın; sorun yoksa listeyi boşaltın.
          </p>
        </div>
      </details>
    </>
  );
}
