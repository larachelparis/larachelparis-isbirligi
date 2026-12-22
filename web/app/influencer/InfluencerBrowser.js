'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { addInfluencerNote, deleteInfluencerNote, deleteInfluencer, updateInfluencer, addInfluencerManual, toggleInfluencerPermission } from '../actions';
import { toggleFavorite } from './portalActions';
import { LEVEL } from './scoring';
import ProductMultiSelect from './ProductMultiSelect';
import ContentGallery from './ContentGallery';
import OfferButton from './OfferButton';
import SaveButton from '../SaveButton';

const sIn = { padding: '4px 7px', borderRadius: 6, border: '1px solid #e7e5e4', fontSize: 11.5 };

const GROUPS = [
  { label: 'Akne / yağlı cilt', re: /akne|yağlı/i, field: 'skin_types' },
  { label: 'Kuru cilt', re: /kuru cilt/i, field: 'skin_types' },
  { label: 'Leke / aydınlatıcı', re: /leke/i, field: 'skin_types' },
  { label: 'Anti-aging', re: /yaşlan/i, field: 'skin_types' },
  { label: 'Karma cilt', re: /karma/i, field: 'skin_types' },
  { label: 'Kepek / yağlı saç', re: /yağlı saç/i, field: 'hair_types' },
  { label: 'Saç dökülmesi', re: /dökül/i, field: 'hair_types' },
  { label: 'Boyalı / yıpranmış saç', re: /boyalı|yıpran/i, field: 'hair_types' },
];
const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('tr-TR'));
const num = (v) => { const n = Number(v); return v == null || v === '' || !isFinite(n) ? null : n; };
const ts = (s) => { if (!s) return null; const t = new Date(s).getTime(); return isNaN(t) ? null : t; };

// Sıralama seçenekleri: get → karşılaştırılacak değer (null = en sona), dir → varsayılan yön.
const SORTS = [
  { key: 'followers', label: 'En yüksek takipçi', dir: 'desc', get: (i) => Math.max(i.ig_followers || 0, i.tt_followers || 0, i.yt_followers || 0) || null },
  { key: 'total', label: 'Toplam takipçi (IG+TT+YT)', dir: 'desc', get: (i) => ((i.ig_followers || 0) + (i.tt_followers || 0) + (i.yt_followers || 0)) || null },
  { key: 'ig', label: 'Instagram takipçisi', dir: 'desc', get: (i) => num(i.ig_followers) },
  { key: 'tt', label: 'TikTok takipçisi', dir: 'desc', get: (i) => num(i.tt_followers) },
  { key: 'yt', label: 'YouTube abonesi', dir: 'desc', get: (i) => num(i.yt_followers) },
  { key: 'engagement', label: 'Etkileşim oranı', dir: 'desc', get: (i) => num(i.engagement_rate) },
  { key: 'likes', label: 'Ortalama beğeni', dir: 'desc', get: (i) => num(i.ig_avg_likes) },
  { key: 'submitted', label: 'Başvuru tarihi', dir: 'desc', get: (i) => ts(i.submitted_at) ?? ts(i.created_at) ?? ts(i.edited_at) },
  { key: 'name', label: 'İsim (A-Z)', dir: 'asc', get: (i) => (i.full_name || i.ig_handle || i.tt_handle || '').trim().toLocaleLowerCase('tr') || null },
  { key: 'lastnote', label: 'Son not / çalışma tarihi', dir: 'desc', get: null },
];
// "Önerilen" ve "Üretici skoru" skor verisine ihtiyaç duyar; get bileşen içinde atanır.
const ALL_SORTS = [
  { key: 'recommended', label: 'Önerilen', dir: 'desc', get: null },
  { key: 'score', label: 'Üretici skoru', dir: 'desc', get: null },
  ...SORTS,
];
const tags = (s) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : []);

const IgIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" style={{ verticalAlign: '-3px' }}>
    <defs><linearGradient id="igg2" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#FEDA75" /><stop offset=".5" stopColor="#D62976" /><stop offset="1" stopColor="#4F5BD5" /></linearGradient></defs>
    <rect width="24" height="24" rx="6" fill="url(#igg2)" /><rect x="6" y="6" width="12" height="12" rx="4" fill="none" stroke="#fff" strokeWidth="1.7" /><circle cx="12" cy="12" r="3" fill="none" stroke="#fff" strokeWidth="1.7" /><circle cx="16.2" cy="7.8" r="1" fill="#fff" />
  </svg>
);
const TtIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" style={{ verticalAlign: '-3px' }}>
    <rect width="24" height="24" rx="6" fill="#000" /><path d="M15 6c.3 1.4 1.2 2.4 2.6 2.6v2c-1 0-1.9-.3-2.7-.8v3.9a3.8 3.8 0 11-3.8-3.8c.2 0 .4 0 .6.05v2.1a1.7 1.7 0 101.2 1.6V6z" fill="#fff" />
  </svg>
);
const YtIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" style={{ verticalAlign: '-3px' }}>
    <rect width="24" height="24" rx="6" fill="#FF0000" /><path d="M10 8.3l6 3.7-6 3.7z" fill="#fff" />
  </svg>
);
const WaIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" style={{ verticalAlign: '-2px' }}>
    <path fill="#fff" d="M12 2a10 10 0 00-8.5 15.3L2 22l4.8-1.4A10 10 0 1012 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-1.7-.1-.4-.1-.9-.3-1.6-.6-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 .9-2.2c.2-.2.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .5l-.4.5c-.2.2-.3.4-.1.7.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.2.1.4.1.6-.1l.7-.9c.2-.2.4-.2.6-.1l1.8.9c.3.1.4.2.5.3.1.3.1.6-.1 1.1z" />
  </svg>
);
const wa = (p) => { const d = String(p || '').replace(/[^\d]/g, ''); return d.length >= 10 ? 'https://wa.me/' + d : null; };
const dfmt = (s) => { if (!s) return null; const d = new Date(s); return isNaN(d) ? null : `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`; };
function Avatar({ src, name }) {
  const [err, setErr] = useState(false);
  const initials = (name || '?').split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  if (src && !err) return <img src={src} alt="" onError={() => setErr(true)} style={{ width: 46, height: 46, borderRadius: 23, objectFit: 'cover', border: '1px solid #e7e5e4', flexShrink: 0 }} />;
  return <div style={{ width: 46, height: 46, borderRadius: 23, background: '#eef2ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 15, flexShrink: 0 }}>{initials}</div>;
}

// --- Düzenleme/ekleme form alanları (ortak) ---
const lbl = { fontSize: 10.5, color: '#a8a29e', display: 'block', marginBottom: 2 };
function Field({ label, name, val = '', ...rest }) {
  return (
    <label style={{ display: 'block' }}>
      <span style={lbl}>{label}</span>
      <input name={name} defaultValue={val ?? ''} style={{ ...sIn, width: '100%', boxSizing: 'border-box' }} {...rest} />
    </label>
  );
}
function EditFields({ v = {} }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
      <div style={{ gridColumn: '1 / -1' }}><Field label="Ad Soyad" name="full_name" val={v.full_name} /></div>
      <Field label="E-posta" name="email" val={v.email} />
      <Field label="Telefon" name="phone" val={v.phone} />
      <div style={{ gridColumn: '1 / -1' }}><Field label="Adres" name="address" val={v.address} /></div>
      <Field label="Instagram kullanıcı adı" name="ig_handle" val={v.ig_handle} placeholder="kullanici" />
      <Field label="IG takipçi" name="ig_followers" val={v.ig_followers} inputMode="numeric" />
      <Field label="TikTok kullanıcı adı" name="tt_handle" val={v.tt_handle} />
      <Field label="TikTok takipçi" name="tt_followers" val={v.tt_followers} inputMode="numeric" />
      <Field label="YouTube kanal" name="yt_handle" val={v.yt_handle} />
      <Field label="YouTube abone" name="yt_followers" val={v.yt_followers} inputMode="numeric" />
      <div style={{ gridColumn: '1 / -1' }}><Field label="Cilt tipleri (virgülle)" name="skin_types" val={v.skin_types} /></div>
      <div style={{ gridColumn: '1 / -1' }}><Field label="Saç tipleri (virgülle)" name="hair_types" val={v.hair_types} /></div>
      <Field label="İşbirliği şekli" name="collab_model" val={v.collab_model} placeholder="Barter / Ücretli" />
      <Field label="İçerik türü" name="content_types" val={v.content_types} />
      <div style={{ gridColumn: '1 / -1' }}><Field label="Önce çalıştığı markalar" name="prev_brands" val={v.prev_brands} /></div>
      <div style={{ gridColumn: '1 / -1' }}><Field label="İstediği ürünler" name="wanted_products" val={v.wanted_products} /></div>
    </div>
  );
}

const ManuelBadge = () => (
  <span title="Elle eklenmiş kayıt (web formundan gelmedi)" style={{ fontSize: 10.5, fontWeight: 600, padding: '2px 7px', borderRadius: 10, background: '#f5f3ff', color: '#7c3aed', border: '1px solid #ddd6fe' }}>✎ Manuel</span>
);

// --- İçerik kullanım / reklam izni ---
// Cevap metinleri portal (ProfileFields.js) ve Primy formunda ("Onay", "Reklam onayı") aynıdır:
//   'Evet, İzin Veriyorum' · 'Şartlı/Görüşmek İstiyorum' · 'Hayır' · 'Hayır/Sadece ürünlere ilişkin …'
// Dönüş: 'yes' | 'conditional' | 'no' | 'unknown'
function permTone(value) {
  // Türkçe küçük harf: 'İ'.toLowerCase() noktalı 'i̇' üretir, 'tr' yereli doğru 'i' verir.
  const v = String(value || '').trim().toLocaleLowerCase('tr');
  if (!v) return 'unknown';
  if (v.startsWith('evet')) return 'yes';
  if (v.startsWith('şartlı') || v.includes('görüş')) return 'conditional';
  if (v.startsWith('hayır')) return 'no';
  return 'unknown'; // tanınmayan cevap: reklam hukuki konu, "Var" sayma
}
const PERM_TONE = {
  yes: { text: 'Var', icon: '✓', bg: '#f0fdf4', fg: '#166534', bd: '#bbf7d0' },
  conditional: { text: 'Şartlı', icon: '?', bg: '#fffbeb', fg: '#92400e', bd: '#fde68a' },
  no: { text: 'Yok', icon: '✕', bg: '#fef2f2', fg: '#b91c1c', bd: '#fecaca' },
  unknown: { text: 'Bilinmiyor', icon: '–', bg: '#fafaf9', fg: '#78716c', bd: '#e7e5e4' },
};
function PermBadge({ label, value }) {
  const t = PERM_TONE[permTone(value)] || PERM_TONE.unknown;
  return (
    <span title={value ? `${label}: ${value}` : `${label}: cevap yok`}
      style={{ fontSize: 11.5, fontWeight: 600, padding: '2px 8px', borderRadius: 10, background: t.bg, color: t.fg, border: `1px solid ${t.bd}` }}>
      {t.icon} {label}: {t.text}
    </span>
  );
}
function PermBadges({ i }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 6 }}>
      <PermBadge label="Kullanım izni" value={i.usage_permission} />
      <PermBadge label="Reklam izni" value={i.ads_permission} />
    </div>
  );
}

function InfluencerCard({ i, products, notes, contents }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="card" style={{ margin: 0, position: 'relative', borderColor: editing ? '#c7d2fe' : (i.manual ? '#ddd6fe' : (i.worked ? '#bbf7d0' : undefined)) }}>
      <div style={{ position: 'absolute', top: 6, right: 8, display: 'flex', gap: 8, alignItems: 'center' }}>
        <button type="button" onClick={() => setEditing((e) => !e)} title="Bilgileri düzenle"
          style={{ border: 'none', background: 'none', color: editing ? '#2563eb' : '#a8a29e', fontSize: 13, cursor: 'pointer' }}>{editing ? '✕' : '✏️'}</button>
        <form action={deleteInfluencer} onSubmit={(e) => { if (!confirm(`"${i.full_name || 'Bu'}" kartını silmek istediğine emin misin?`)) e.preventDefault(); }}>
          <input type="hidden" name="id" value={i.id} />
          <button type="submit" title="Kartı sil" style={{ border: 'none', background: 'none', color: '#d1cfcb', fontSize: 13, cursor: 'pointer' }}>🗑</button>
        </form>
      </div>

      {editing ? (
        <form action={updateInfluencer} onSubmit={() => setTimeout(() => setEditing(false), 50)}>
          <input type="hidden" name="id" value={i.id} />
          <p style={{ margin: '0 0 8px', fontSize: 13, fontWeight: 600, color: '#4338ca' }}>✏️ {i.full_name || 'Influencer'} düzenle</p>
          <EditFields v={i} />
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <SaveButton saved="Kaydedildi ✓" style={{ padding: '5px 14px', borderRadius: 6, border: 'none', background: '#2563eb', color: '#fff', fontSize: 12.5, cursor: 'pointer' }}>Kaydet</SaveButton>
            <button type="button" onClick={() => setEditing(false)} style={{ padding: '5px 12px', borderRadius: 6, border: '1px solid #e7e5e4', background: '#fff', color: '#57534e', fontSize: 12.5, cursor: 'pointer' }}>Vazgeç</button>
          </div>
        </form>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 10, marginBottom: 6 }}>
            <Avatar src={i.ig_profile_pic} name={i.full_name} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 2, paddingRight: 42 }}>
                <span style={{ fontWeight: 600, fontSize: 16 }}>{i.full_name || '—'}</span>
                {i.manual && <ManuelBadge />}
                {i.collab_model && <span style={{ fontSize: 11.5, padding: '2px 7px', borderRadius: 10, background: /barter/i.test(i.collab_model) ? '#f0fdf4' : '#eff6ff', color: /barter/i.test(i.collab_model) ? '#16a34a' : '#2563eb' }}>{/barter/i.test(i.collab_model) ? (/ücretli/i.test(i.collab_model) ? 'Barter+Ücretli' : 'Barter') : 'Ücretli'}</span>}
              </div>
              <div style={{ fontSize: 14 }}>
                {i.ig_handle && <div><IgIcon /> <a href={`https://instagram.com/${i.ig_handle}`} target="_blank" rel="noreferrer" style={{ color: '#c13584' }}>@{i.ig_handle}</a> <b>{fmt(i.ig_followers)}</b></div>}
                {i.tt_handle && <div><TtIcon /> <a href={`https://tiktok.com/@${i.tt_handle}`} target="_blank" rel="noreferrer" style={{ color: '#111' }}>@{i.tt_handle}</a> <b>{fmt(i.tt_followers)}</b></div>}
                {i.yt_handle && <div><YtIcon /> {i.yt_handle.slice(0, 24)} {i.yt_followers ? <b>{fmt(i.yt_followers)}</b> : ''}</div>}
              </div>
            </div>
          </div>
          {i.manual && (i.permission_confirmed ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: '#166534', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 6, padding: '4px 8px', marginBottom: 6 }}>
              <span>✓ Paylaşım izni teyit edildi{dfmt(i.permission_confirmed_at) ? ` · ${dfmt(i.permission_confirmed_at)}` : ''}</span>
              <form action={toggleInfluencerPermission} style={{ marginLeft: 'auto' }}>
                <input type="hidden" name="id" value={i.id} /><input type="hidden" name="confirmed" value="false" />
                <button type="submit" title="Teyidi geri al" style={{ border: 'none', background: 'none', color: '#78716c', fontSize: 11, cursor: 'pointer', textDecoration: 'underline' }}>geri al</button>
              </form>
            </div>
          ) : (
            <div style={{ fontSize: 12, color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 6, padding: '6px 8px', marginBottom: 6 }}>
              <div style={{ marginBottom: 5 }}>⚠ <b>Paylaşım izinleri teyit edilmelidir.</b> Bu kayıt elle eklendi; içerik paylaşım/kullanım izni web formundan alınmadı.</div>
              <form action={toggleInfluencerPermission}>
                <input type="hidden" name="id" value={i.id} /><input type="hidden" name="confirmed" value="true" />
                <SaveButton saved="Teyit edildi ✓" style={{ padding: '3px 10px', borderRadius: 6, border: 'none', background: '#d97706', color: '#fff', fontSize: 11.5, cursor: 'pointer' }}>İzni teyit ettim</SaveButton>
              </form>
            </div>
          ))}
          {(!i.manual || i.usage_permission || i.ads_permission) && <PermBadges i={i} />}
          {(i.ig_avg_likes || i.engagement_rate) && (
            <div style={{ fontSize: 12.5, color: '#57534e', marginBottom: 6, background: '#f9fafb', borderRadius: 6, padding: '4px 8px' }}>
              ❤ ort. {fmt(i.ig_avg_likes)} beğeni{i.ig_avg_views ? ` · ${fmt(i.ig_avg_views)} izlenme` : ''}{i.engagement_rate ? ` · etkileşim %${i.engagement_rate}` : ''}
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
            {tags(i.skin_types).map((t, ti) => <span key={'s' + ti} style={{ fontSize: 11.5, padding: '2px 7px', borderRadius: 8, background: '#f0fdf4', color: '#16a34a' }}>{t}</span>)}
            {tags(i.hair_types).map((t, ti) => <span key={'h' + ti} style={{ fontSize: 11.5, padding: '2px 7px', borderRadius: 8, background: '#fffbeb', color: '#d97706' }}>{t}</span>)}
          </div>
          {i.content_types && <p style={{ margin: '0 0 5px', fontSize: 12.5, color: '#78716c' }}>{i.content_types}</p>}
          {i.prev_brands && <p style={{ margin: '0 0 5px', fontSize: 12.5 }}><span style={{ color: '#a8a29e' }}>🏢 Önce çalıştığı:</span> {i.prev_brands}</p>}
          {i.wanted_products && <p style={{ margin: '0 0 5px', fontSize: 12.5, color: '#78716c' }}>🎯 İstediği: {i.wanted_products}</p>}
          <div style={{ fontSize: 12.5, color: '#a8a29e', borderTop: '1px solid #f5f5f4', paddingTop: 6 }}>
            {dfmt(i.submitted_at) && <div style={{ marginBottom: 3 }}>📅 Başvuru: {dfmt(i.submitted_at)}</div>}
            {i.manual && !dfmt(i.submitted_at) && <div style={{ marginBottom: 3, color: '#7c3aed' }}>✎ Elle eklendi{dfmt(i.edited_at) ? ` · son düzenleme ${dfmt(i.edited_at)}` : ''}</div>}
            {!i.manual && dfmt(i.edited_at) && <div style={{ marginBottom: 3, color: '#7c3aed' }}>✏️ Elle düzenlendi: {dfmt(i.edited_at)}</div>}
            {i.address && <div style={{ marginBottom: 3, color: '#78716c' }}>📍 {i.address}</div>}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {i.email && <span>✉ {i.email}</span>}
              {i.phone && <span>☎ {i.phone}</span>}
              {wa(i.phone) && <a href={wa(i.phone)} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '2px 9px', borderRadius: 12, background: '#25D366', color: '#fff', fontSize: 11, textDecoration: 'none', fontWeight: 600 }}><WaIcon /> WhatsApp</a>}
              <ContentGallery influencer={i} contents={contents || []} />
            </div>
          </div>
          <div style={{ borderTop: '1px solid #f5f5f4', marginTop: 6, paddingTop: 6 }}>
            {(notes || []).map((n) => (
              <div key={n.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '5px 0', borderBottom: '1px solid #fafaf9' }}>
                <span style={{ color: '#16a34a', fontSize: 12, marginTop: 1 }}>✓</span>
                <div style={{ flex: 1, fontSize: 12.5, color: '#44403c' }}>
                  {n.work_date && <span style={{ color: '#a8a29e' }}>{n.work_date} · </span>}
                  {n.note && <span>{n.note}</span>}
                  {n.sent_products && <span style={{ color: '#15803d' }}> · 🎁 {n.sent_products}</span>}
                  {n.paid_amount ? <span style={{ color: '#b45309' }}> · 💸 {Number(n.paid_amount).toLocaleString('tr-TR')}₺</span> : null}
                </div>
                <form action={deleteInfluencerNote}>
                  <input type="hidden" name="note_id" value={n.id} /><input type="hidden" name="id" value={i.id} />
                  <button type="submit" title="Notu sil" style={{ padding: '2px 6px', borderRadius: 5, border: '1px solid #fecaca', background: '#fff', color: '#dc2626', fontSize: 11, cursor: 'pointer' }}>🗑</button>
                </form>
              </div>
            ))}
            <form key={`addnote-${(notes || []).length}`} action={addInfluencerNote} style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center', marginTop: 5 }}>
              <input type="hidden" name="id" value={i.id} />
              <input type="date" name="work_date" style={sIn} />
              <input type="text" name="work_note" placeholder="Yeni not / verim" style={{ ...sIn, flex: 1, minWidth: 110 }} />
              <ProductMultiSelect name="sent_products" products={products} />
              <input type="text" name="paid_amount" inputMode="decimal" placeholder="💸 Ödenen ₺" style={{ ...sIn, width: 90 }} />
              <SaveButton saved="Eklendi ✓" style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: '#16a34a', color: '#fff', fontSize: 11.5, cursor: 'pointer' }}>+ Not ekle</SaveButton>
            </form>
          </div>
        </>
      )}
    </div>
  );
}

function AddManual() {
  const [open, setOpen] = useState(false);
  return (
    <div className="card" style={{ marginBottom: 12, borderColor: open ? '#c7d2fe' : undefined }}>
      <button type="button" onClick={() => setOpen((o) => !o)}
        style={{ border: 'none', background: 'none', color: '#4338ca', fontSize: 13.5, fontWeight: 600, cursor: 'pointer', padding: 0 }}>
        {open ? '✕ Kapat' : '＋ Manuel influencer ekle'}
      </button>
      {open && (
        <form action={addInfluencerManual} onSubmit={() => setTimeout(() => setOpen(false), 50)} style={{ marginTop: 10 }}>
          <p className="sub" style={{ margin: '0 0 8px' }}>Web formundan gelmeyen influencer’ı elle ekle. En az <b>Ad Soyad</b> veya <b>Instagram kullanıcı adı</b> gir. Kayıt <b>✎ Manuel</b> olarak işaretlenir.</p>
          <EditFields />
          <div style={{ marginTop: 10 }}>
            <SaveButton saved="Eklendi ✓" style={{ padding: '5px 14px', borderRadius: 6, border: 'none', background: '#4338ca', color: '#fff', fontSize: 12.5, cursor: 'pointer' }}>Manuel ekle</SaveButton>
          </div>
        </form>
      )}
    </div>
  );
}

// --- Kolaj düzeni: üretici kartı, öne çıkanlar, detay paneli ---

// Etkileşim oranı bizim ölçümümüz (sync_influencer_stats: son gönderilerin ort. beğenisi ÷ takipçi).
// %30 üstü genelde az takipçili ya da eksik ölçülmüş hesaptır; "kontrol et" ile ayrılır.
export function engInfo(rate) {
  const v = num(rate);
  if (v == null) return null;
  const text = `%${v.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`;
  if (v > 30) return { v, text, label: 'Kontrol et', tone: 'odd' };
  if (v >= 6) return { v, text, label: 'Çok iyi', tone: 'top' };
  if (v >= 3) return { v, text, label: 'İyi', tone: 'good' };
  if (v >= 1) return { v, text, label: 'Orta', tone: 'mid' };
  return { v, text, label: 'Düşük', tone: 'low' };
}
const short = (n) => {
  const v = num(n);
  if (!v) return null;
  if (v >= 1e6) return `${(v / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}Mn`;
  if (v >= 1e3) return `${(v / 1e3).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}B`;
  return String(v);
};
const place = (i) => [i.district, i.city].filter(Boolean).join(', ');
const canOffer = (i) => i.portal_status === 'active' && i.auth_user_id;

// Seviye her kartta görünür (geçmişi olmayan 1. Seviye); tıklayınca seviye açıklama sayfası açılır.
function LevelBadge({ s }) {
  const l = LEVEL[s?.level] || LEVEL.kesifci;
  const stop = (e) => e.stopPropagation();
  return (
    <>
      <a href="/influencer/seviyeler" onClick={stop} className="cr-badge lv-link" style={{ background: l.bg, color: l.color }}
        title={s?.score != null ? `Skor ${s.score} · seviyeler nasıl belirlenir?` : 'Seviyeler nasıl belirlenir?'}>{l.label}</a>
      {s?.elite && <a href="/influencer/seviyeler#elit" onClick={stop} className="cr-badge elite lv-link" title={`Skor ${s.score} · ${s.done} iş tamamladı`}>Elit performans</a>}
    </>
  );
}

function FavButton({ i }) {
  return (
    <form action={toggleFavorite} onClick={(e) => e.stopPropagation()}>
      <input type="hidden" name="influencer_id" value={i.id} />
      <input type="hidden" name="on" value={i.favorite ? '0' : '1'} />
      <button className={i.favorite ? 'cr-icon on' : 'cr-icon'} aria-pressed={!!i.favorite}
        aria-label={i.favorite ? 'Favorilerden çıkar' : 'Favorilere ekle'} title={i.favorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill={i.favorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
        </svg>
      </button>
    </form>
  );
}

function CreatorCard({ i, s, offered, onOpen }) {
  const e = engInfo(i.engagement_rate);
  const name = i.full_name || i.ig_name || (i.ig_handle ? '@' + i.ig_handle : '—');
  const skin = tags(i.skin_types), hair = tags(i.hair_types);
  const shown = [...skin.map((t) => ['s', t]), ...hair.map((t) => ['h', t])];
  const reach = [
    i.ig_followers ? ['Instagram', <IgIcon key="i" />, short(i.ig_followers)] : null,
    i.tt_followers ? ['TikTok', <TtIcon key="t" />, short(i.tt_followers)] : null,
    i.yt_followers ? ['YouTube', <YtIcon key="y" />, short(i.yt_followers)] : null,
  ].filter(Boolean);
  const waUrl = wa(i.phone);
  return (
    <article className="cr-card">
      <div className="cr-head">
        <button type="button" className="cr-who" onClick={() => onOpen(i.id)}>
          <Avatar src={i.ig_profile_pic} name={name} />
          <span className="cr-name">
            <b>{name}</b>
            <span>{place(i) || (i.ig_handle ? '@' + i.ig_handle : i.tt_handle ? '@' + i.tt_handle : 'Konum yok')}</span>
          </span>
        </button>
        <FavButton i={i} />
      </div>

      <div className="cr-badges">
        <LevelBadge s={s} />
        {i.worked && <span className="cr-badge done">Çalıştık</span>}
        {canOffer(i) && <span className="cr-badge member">Portal üyesi</span>}
        {offered && <span className="cr-badge offer">Teklif gönderildi</span>}
        {i.manual && <span className="cr-badge manual">Manuel</span>}
      </div>

      {/* İzin cevabı olan kartlarda göster; cevapsız binlerce kartta "Bilinmiyor" kalabalık yapmasın */}
      {(i.ads_permission || i.usage_permission) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          <PermBadge label="Reklam" value={i.ads_permission} />
          <PermBadge label="Kullanım" value={i.usage_permission} />
        </div>
      )}

      <button type="button" className={`cr-eng ${e ? 'eng-' + e.tone : 'eng-none'}`} onClick={() => onOpen(i.id)}
        aria-label={e ? `Etkileşim oranı ${e.text}, ${e.label}` : 'Etkileşim oranı ölçülmedi'}>
        <span className="cr-eng-top">
          <span className="cr-eng-label">Etkileşim oranı</span>
          {e && <span className="cr-eng-tone">{e.label}</span>}
        </span>
        <span className="cr-eng-n">{e ? e.text : 'Ölçülmedi'}</span>
        <span className="cr-eng-sub">
          {e
            ? [i.ig_avg_likes ? `ort. ${fmt(i.ig_avg_likes)} beğeni` : null, i.ig_avg_views ? `${fmt(i.ig_avg_views)} izlenme` : null].filter(Boolean).join(' · ') || 'Instagram son gönderileri'
            : i.ig_handle ? 'Instagram istatistiği henüz çekilmedi' : 'Instagram hesabı yok'}
        </span>
      </button>

      <div className="cr-reach">
        {reach.length ? reach.map(([label, icon, n]) => <span key={label} title={label}>{icon} {n}</span>) : <span className="cr-muted">Takipçi bilgisi yok</span>}
        {s?.score != null && <span className="cr-score" title="Tamamlama, teslim hızı ve revizyonsuzluktan hesaplanan üretici skoru">★ {s.score}</span>}
      </div>

      {shown.length > 0 && (
        <div className="cr-tags">
          {shown.slice(0, 3).map(([k, t], n) => <span key={n} className={k === 's' ? 'skin' : 'hair'}>{t}</span>)}
          {shown.length > 3 && <span className="more">+{shown.length - 3}</span>}
        </div>
      )}

      <div className="cr-actions">
        <button type="button" className="cr-btn" onClick={() => onOpen(i.id)}>Profili görüntüle</button>
        {canOffer(i)
          ? <button type="button" className="cr-btn primary" onClick={() => onOpen(i.id, true)}>Teklif gönder</button>
          : waUrl
            ? <a className="cr-btn wa" href={waUrl} target="_blank" rel="noreferrer" title="Portala kayıtlı değil; teklif yalnız portal üyelerine gider">WhatsApp</a>
            : <span className="cr-btn ghost" title="Teklif yalnız portala kayıtlı üreticilere gönderilebilir">Portalda değil</span>}
      </div>
    </article>
  );
}

function Highlights({ items, scores, onOpen }) {
  if (!items.length) return null;
  return (
    <section className="cr-high" aria-label="Öne çıkanlar">
      <p className="cr-high-title">Öne çıkanlar</p>
      <div className="cr-high-row">
        {items.map((i) => {
          const s = scores[i.id];
          const e = engInfo(i.engagement_rate);
          const name = i.full_name || i.ig_name || '@' + (i.ig_handle || '');
          return (
            <button key={i.id} type="button" className="cr-high-item" onClick={() => onOpen(i.id)}>
              <Avatar src={i.ig_profile_pic} name={name} />
              <span className="cr-name">
                <b>{name}</b>
                <span>{place(i) || (i.ig_handle ? '@' + i.ig_handle : '')}</span>
              </span>
              {s?.elite
                ? <span className="cr-badge elite">Elit performans</span>
                : e ? <span className={`cr-badge eng-${e.tone}`}>Etkileşim {e.text}</span>
                  : <span className="cr-badge" style={{ background: (LEVEL[s?.level] || LEVEL.kesifci).bg, color: (LEVEL[s?.level] || LEVEL.kesifci).color }}>{(LEVEL[s?.level] || LEVEL.kesifci).label}</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Drawer({ i, s, offered, offerOpen, onClose, products, notes, contents, offerCampaigns }) {
  useEffect(() => {
    const onKey = (ev) => { if (ev.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  const e = engInfo(i.engagement_rate);
  return (
    <div className="cr-drawer-wrap" role="presentation" onClick={onClose}>
      <aside className="cr-drawer" role="dialog" aria-modal="true" aria-label={`${i.full_name || 'Üretici'} profili`} onClick={(ev) => ev.stopPropagation()}>
        <div className="cr-drawer-head">
          <b>Üretici profili</b>
          <button type="button" className="cr-icon" onClick={onClose} aria-label="Kapat" autoFocus>✕</button>
        </div>
        <div className="cr-drawer-stats">
          <div><span>Etkileşim</span><b>{e ? e.text : '—'}</b><small>{e ? e.label : 'ölçülmedi'}</small></div>
          <div><span>Ort. beğeni</span><b>{short(i.ig_avg_likes) || '—'}</b><small>Instagram</small></div>
          <div><span>Ort. izlenme</span><b>{short(i.ig_avg_views) || '—'}</b><small>Instagram</small></div>
          <div><span>Skor</span><b>{s?.score ?? '—'}</b><small>{s ? `${s.done} iş · ${(LEVEL[s.level] || LEVEL.kesifci).label}` : 'iş geçmişi yok'}</small></div>
        </div>
        {i.stats_updated_at && <p className="cr-drawer-note">İstatistik ölçümü: {dfmt(i.stats_updated_at)}{s?.avgDays != null ? ` · ortalama teslim ${s.avgDays.toLocaleString('tr-TR')} gün` : ''}{s?.revisionRate != null ? ` · revizyon %${s.revisionRate}` : ''}</p>}
        <div className="cr-badges" style={{ margin: '0 0 10px' }}>
          <LevelBadge s={s} />
          {offered && <span className="cr-badge offer">Daha önce teklif gönderildi</span>}
        </div>
        {canOffer(i) && offerCampaigns.length > 0 && (
          <div style={{ marginBottom: 12 }}><OfferButton influencer={i} campaigns={offerCampaigns} defaultOpen={offerOpen} /></div>
        )}
        <InfluencerCard i={i} products={products} notes={notes} contents={contents} />
      </aside>
    </div>
  );
}

const TABS = [
  { key: 'all', label: 'Üreticiler' },
  { key: 'fav', label: 'Favoriler' },
  { key: 'worked', label: 'Çalıştıklarım' },
  { key: 'offers', label: 'Teklifler' },
];
const PAGE = 48;

export default function InfluencerBrowser({ influencers, products = [], notesByInf = {}, contentsByInf = {}, offerCampaigns = [], scores = {}, offeredIds = [] }) {
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [group, setGroup] = useState(null);
  const [platform, setPlatform] = useState('all');
  const [collab, setCollab] = useState('all');
  const [tier, setTier] = useState('all');
  const [minEng, setMinEng] = useState(0);
  const [src, setSrc] = useState('all');
  const [permPending, setPermPending] = useState(false);
  const [adsOk, setAdsOk] = useState(false);
  const [sortBy, setSortBy] = useState('recommended');
  const [sortDir, setSortDir] = useState('desc');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [openId, setOpenId] = useState(null);
  const [offerOpen, setOfferOpen] = useState(false);
  const offered = useMemo(() => new Set(offeredIds), [offeredIds]);

  const open = useCallback((id, withOffer = false) => { setOpenId(id); setOfferOpen(withOffer); }, []);
  const close = useCallback(() => setOpenId(null), []);

  const maxF = (i) => Math.max(i.ig_followers || 0, i.tt_followers || 0);
  const pickSort = (key) => { setSortBy(key); setSortDir((ALL_SORTS.find((s) => s.key === key) || ALL_SORTS[0]).dir); setLimit(PAGE); };
  const lastNote = (i) => {
    let best = null;
    for (const n of notesByInf[i.id] || []) { const t = ts(n.work_date) ?? ts(n.created_at); if (t != null && (best == null || t > best)) best = t; }
    return best;
  };
  // Önerilen: önce üretici skoru, sonra ölçülmüş etkileşim (makul aralıkta), sonra erişim.
  const recommended = (i) => {
    const e = engInfo(i.engagement_rate);
    return (scores[i.id]?.score ?? 0) * 1000 + (e && e.tone !== 'odd' ? e.v * 10 : 0) + Math.log10(1 + maxF(i));
  };
  const sortDef = ALL_SORTS.find((s) => s.key === sortBy) || ALL_SORTS[0];
  const sortGet = sortDef.key === 'lastnote' ? lastNote : sortDef.key === 'recommended' ? recommended : sortDef.key === 'score' ? (i) => scores[i.id]?.score ?? null : sortDef.get;
  const cmp = (a, b) => {
    const va = sortGet(a), vb = sortGet(b);
    if (va == null && vb == null) return 0;
    if (va == null) return 1; // boş değerler yöne bakmadan en sonda
    if (vb == null) return -1;
    const r = typeof va === 'string' ? va.localeCompare(vb, 'tr') : va - vb;
    return sortDir === 'asc' ? r : -r;
  };

  const inTab = (i) => (tab === 'fav' ? i.favorite : tab === 'worked' ? i.worked : tab === 'offers' ? offered.has(i.id) : true);
  const tabCount = {
    all: influencers.length,
    fav: influencers.filter((i) => i.favorite).length,
    worked: influencers.filter((i) => i.worked).length,
    offers: influencers.filter((i) => offered.has(i.id)).length,
  };

  const qn = q.trim().toLocaleLowerCase('tr');
  const list = influencers.filter((i) => {
    if (!inTab(i)) return false;
    if (qn) {
      const hay = [i.full_name, i.ig_name, i.ig_handle, i.tt_handle, i.yt_handle, i.email, i.phone, i.city, i.district, i.address, i.prev_brands, i.wanted_products, i.content_types]
        .filter(Boolean).join(' ').toLocaleLowerCase('tr');
      if (!hay.includes(qn)) return false;
    }
    if (group != null) { const g = GROUPS[group]; if (!g.re.test(i[g.field] || '')) return false; }
    if (platform === 'instagram' && !i.ig_handle) return false;
    if (platform === 'tiktok' && !i.tt_handle) return false;
    if (platform === 'youtube' && !i.yt_handle) return false;
    if (collab === 'barter' && !/barter/i.test(i.collab_model || '')) return false;
    if (collab === 'ucretli' && !/ücretli/i.test(i.collab_model || '')) return false;
    if (tier === 'nano' && maxF(i) >= 10000) return false;
    if (tier === 'micro' && (maxF(i) < 10000 || maxF(i) >= 100000)) return false;
    if (tier === 'orta' && maxF(i) < 100000) return false;
    if (minEng === -1 && num(i.engagement_rate) == null) return false;
    if (minEng > 0 && (Number(i.engagement_rate) || 0) < minEng) return false;
    if (src === 'manual' && !i.manual) return false;
    if (src === 'form' && i.manual) return false;
    if (src === 'portal' && !canOffer(i)) return false;
    if (permPending && !(i.manual && !i.permission_confirmed)) return false;
    if (adsOk && permTone(i.ads_permission) !== 'yes') return false; // "Şartlı" dahil değil
    return true;
  }).sort(cmp);

  // Öne çıkanlar: elit/seviyeli üreticiler, sonra "iyi" ve üstü ölçülmüş etkileşim (%3–30, en az 1.000 takipçi).
  const highlights = useMemo(() => {
    const ranked = influencers.filter((i) => scores[i.id]?.elite || (scores[i.id] && scores[i.id].level !== 'kesifci'))
      .sort((a, b) => (scores[b.id]?.score ?? 0) - (scores[a.id]?.score ?? 0));
    const seen = new Set(ranked.map((i) => i.id));
    const byEng = influencers.filter((i) => !seen.has(i.id) && maxF(i) >= 1000 && ['top', 'good'].includes(engInfo(i.engagement_rate)?.tone))
      .sort((a, b) => num(b.engagement_rate) - num(a.engagement_rate));
    return [...ranked, ...byEng].slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [influencers, scores]);

  const activeFilters = [group != null, platform !== 'all', collab !== 'all', tier !== 'all', minEng !== 0, src !== 'all', permPending, adsOk].filter(Boolean).length;
  const reset = () => { setGroup(null); setPlatform('all'); setCollab('all'); setTier('all'); setMinEng(0); setSrc('all'); setPermPending(false); setAdsOk(false); setLimit(PAGE); };
  const manualCount = influencers.filter((i) => i.manual).length;
  const portalCount = influencers.filter(canOffer).length;
  const measured = influencers.filter((i) => num(i.engagement_rate) != null).length;
  const permPendingCount = influencers.filter((i) => i.manual && !i.permission_confirmed).length;
  const adsOkCount = influencers.filter((i) => permTone(i.ads_permission) === 'yes').length;
  const chip = (active, on, label, color = '#2563eb', key) => (
    <button key={key} type="button" aria-pressed={active} onClick={() => { on(); setLimit(PAGE); }} style={{ padding: '5px 12px', borderRadius: 16, border: `1px solid ${active ? color : '#e7e5e4'}`, background: active ? color : '#fff', color: active ? '#fff' : '#57534e', fontSize: 12.5, cursor: 'pointer' }}>{label}</button>
  );
  const sel = openId != null ? influencers.find((i) => i.id === openId) : null;

  return (
    <>
      <div className="cr-tabs" role="tablist" aria-label="Üretici listeleri">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={tab === t.key ? 'on' : ''}
            onClick={() => { setTab(t.key); setLimit(PAGE); }}>
            {t.label}{tabCount[t.key] ? <span>{tabCount[t.key].toLocaleString('tr-TR')}</span> : null}
          </button>
        ))}
      </div>

      {tab === 'all' && <Highlights items={highlights} scores={scores} onOpen={open} />}

      <div className="cr-search">
        <label className="cr-q">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} placeholder="İsim, kullanıcı adı, şehir, e-posta ara…" aria-label="Üretici ara" />
          {q && <button type="button" onClick={() => setQ('')} aria-label="Aramayı temizle">✕</button>}
        </label>
        <select value={sortBy} onChange={(e) => pickSort(e.target.value)} aria-label="Sıralama" className="cr-sort">
          {ALL_SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        <button type="button" className="cr-dir" onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))} title="Sıralama yönünü değiştir"
          aria-label={sortDir === 'asc' ? 'Artan sıralama' : 'Azalan sıralama'}>{sortDir === 'asc' ? '↑' : '↓'}</button>
      </div>

      <div className="cr-filters">
        <button type="button" className="cr-filters-head" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((o) => !o)}>
          <span>Filtreler · <b>{list.length.toLocaleString('tr-TR')}</b> üretici{activeFilters ? <em>{activeFilters} filtre açık</em> : null}</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{ transform: filtersOpen ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}><path d="m6 9 6 6 6-6" /></svg>
        </button>
        {filtersOpen && (
          <div className="cr-filters-body">
            <p className="cr-f-label">Ürün grubu (cilt/saç tipi)</p>
            <div className="cr-f-row">
              {chip(group == null, () => setGroup(null), 'Tümü', '#78716c')}
              {GROUPS.map((g, idx) => chip(group === idx, () => setGroup(group === idx ? null : idx), g.label, g.field === 'hair_types' ? '#d97706' : '#16a34a', 'g' + idx))}
            </div>
            <p className="cr-f-label">Etkileşim oranı (bizim ölçümümüz · {measured} kişi ölçüldü)</p>
            <div className="cr-f-row">
              {chip(minEng === 0, () => setMinEng(0), 'Hepsi', '#78716c')}
              {chip(minEng === -1, () => setMinEng(-1), 'Ölçülenler', '#2563eb')}
              {chip(minEng === 1, () => setMinEng(1), '≥%1', '#16a34a')}
              {chip(minEng === 3, () => setMinEng(3), '≥%3', '#16a34a')}
              {chip(minEng === 6, () => setMinEng(6), '≥%6', '#16a34a')}
            </div>
            <p className="cr-f-label">Takipçi ve platform</p>
            <div className="cr-f-row">
              {chip(tier === 'all', () => setTier('all'), 'Her boyut', '#78716c')}
              {chip(tier === 'nano', () => setTier('nano'), 'Nano <10B', '#78716c')}
              {chip(tier === 'micro', () => setTier('micro'), 'Mikro 10-100B', '#78716c')}
              {chip(tier === 'orta', () => setTier('orta'), 'Büyük 100B+', '#78716c')}
              <span className="cr-f-sep" />
              {chip(platform === 'all', () => setPlatform('all'), 'Tüm platformlar', '#78716c')}
              {chip(platform === 'instagram', () => setPlatform('instagram'), 'Instagram', '#e1306c')}
              {chip(platform === 'tiktok', () => setPlatform('tiktok'), 'TikTok', '#111')}
              {chip(platform === 'youtube', () => setPlatform('youtube'), 'YouTube', '#ff0000')}
            </div>
            <p className="cr-f-label">İş birliği ve kaynak</p>
            <div className="cr-f-row">
              {chip(collab === 'all', () => setCollab('all'), 'Her model', '#78716c')}
              {chip(collab === 'barter', () => setCollab('barter'), 'Barter', '#16a34a')}
              {chip(collab === 'ucretli', () => setCollab('ucretli'), 'Ücretli', '#2563eb')}
              <span className="cr-f-sep" />
              {chip(src === 'all', () => setSrc('all'), 'Tüm kaynaklar', '#78716c')}
              {chip(src === 'portal', () => setSrc('portal'), `Portal üyesi${portalCount ? ` (${portalCount})` : ''}`, '#7c3aed')}
              {chip(src === 'form', () => setSrc('form'), 'Web formu', '#2563eb')}
              {chip(src === 'manual', () => setSrc('manual'), `Manuel${manualCount ? ` (${manualCount})` : ''}`, '#7c3aed')}
            </div>
            <p className="cr-f-label">İzinler</p>
            <div className="cr-f-row">
              {chip(adsOk, () => setAdsOk((v) => !v), `Reklam izni var${adsOkCount ? ` (${adsOkCount.toLocaleString('tr-TR')})` : ''}`, '#16a34a')}
              {chip(permPending, () => setPermPending((v) => !v), `İzin bekleyen${permPendingCount ? ` (${permPendingCount})` : ''}`, '#d97706')}
            </div>
            {activeFilters > 0 && <button type="button" className="cr-reset" onClick={reset}>Filtreleri temizle</button>}
          </div>
        )}
      </div>

      <AddManual />

      <p className="sub" style={{ margin: '0 0 10px' }}>{list.length.toLocaleString('tr-TR')} içerik üreticisi{group != null ? ` · ${GROUPS[group].label}` : ''}</p>

      <div className="cr-grid">
        {list.slice(0, limit).map((i) => (
          <CreatorCard key={i.id} i={i} s={scores[i.id]} offered={offered.has(i.id)} onOpen={open} />
        ))}
      </div>
      {list.length === 0 && <p className="sub">Bu filtreye uyan üretici yok.</p>}
      {list.length > limit && (
        <div style={{ textAlign: 'center', marginTop: 14 }}>
          <button type="button" className="cr-btn" style={{ minWidth: 220 }} onClick={() => setLimit((n) => n + PAGE)}>
            Daha fazla göster ({(list.length - limit).toLocaleString('tr-TR')} kaldı)
          </button>
        </div>
      )}

      {sel && (
        <Drawer i={sel} s={scores[sel.id]} offered={offered.has(sel.id)} offerOpen={offerOpen} onClose={close}
          products={products} notes={notesByInf[sel.id]} contents={contentsByInf[sel.id]} offerCampaigns={offerCampaigns} />
      )}
    </>
  );
}
