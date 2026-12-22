-- Influencer portalı (isbirligi.mineaderm.com) — 2026-11-20. Yalnız ekleme; mevcut veriye dokunmaz.
--
-- Erişim modeli:
--   * Panel (mağaza sahibi): dört yeni tabloda is_tenant_member(tenant_id) ile tam erişim.
--   * Portal (influencer): tablolara doğrudan yazamaz. Yalnız yayındaki projeleri okuyabilir
--     (campaigns_portal_read); kendi profili ve başvuruları için portal_* fonksiyonlarını kullanır.
--     Böylece admin notu, ödeme notu gibi iç alanlar influencer'a hiç dönmez.
--   * influencers tablosuna portal için politika EKLENMEDİ (iç notlar var); profil portal_me() ile okunur.

-- 1) influencers: portal sütunları -------------------------------------------------------------
alter table public.influencers
  add column if not exists auth_user_id uuid references auth.users(id) on delete set null,
  add column if not exists city text,
  add column if not exists district text,
  add column if not exists portal_status text not null default 'none'
    check (portal_status in ('none','pending','active','blocked')),
  add column if not exists portal_joined_at timestamptz,
  add column if not exists kvkk_accepted_at timestamptz;

create unique index if not exists influencers_auth_user on public.influencers (auth_user_id) where auth_user_id is not null;
create index if not exists influencers_email_lower on public.influencers (lower(btrim(email)));

-- 2) Projeler ----------------------------------------------------------------------------------
create table if not exists public.campaigns (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  status text not null default 'draft' check (status in ('draft','open','closed')),
  title text not null,
  cover_image text,
  summary text,
  collab_type text not null default 'barter' check (collab_type in ('barter','paid')),
  fee_amount numeric,                       -- ücretli projede sabit tutar (TL)
  products jsonb not null default '[]',     -- [{id,title,image,value}]
  product_value numeric,
  platforms text[] not null default '{}',   -- instagram / tiktok / youtube
  content_types text[] not null default '{}',
  video_seconds_min int,
  video_seconds_max int,
  content_count int not null default 1,
  delivery_days int,                        -- ürün ulaştıktan sonra kaç gün
  apply_deadline date,
  quota int,
  min_followers int,
  skin_types text,
  hair_types text,
  cities text,
  brief text,
  dos text,
  donts text,
  hashtags text,
  usage_ads boolean not null default false,
  wants_spark_code boolean not null default false,
  wants_ig_partnership boolean not null default false,
  published_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists campaigns_tenant_status on public.campaigns (tenant_id, status);

-- 3) Başvurular --------------------------------------------------------------------------------
create table if not exists public.campaign_applications (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  campaign_id bigint not null references public.campaigns(id) on delete cascade,
  influencer_id bigint not null references public.influencers(id) on delete cascade,
  status text not null default 'applied' check (status in (
    'applied','approved','waitlist','rejected','shipped','delivered',
    'content_submitted','revision','content_approved','published','completed','cancelled')),
  note text,                 -- influencer'ın başvuru notu
  address_snapshot text,
  phone_snapshot text,
  admin_note text,           -- iç not; portala dönmez
  decided_at timestamptz,
  cargo_company text,
  cargo_tracking text,
  shipped_at timestamptz,
  delivered_at timestamptz,
  fee_amount numeric,
  payment_status text not null default 'none' check (payment_status in ('none','pending','paid')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, influencer_id)
);
create index if not exists campaign_applications_influencer on public.campaign_applications (influencer_id);
create index if not exists campaign_applications_tenant_status on public.campaign_applications (tenant_id, status);

-- 4) Teslim edilen içerik (Faz 2'de kullanılacak) ----------------------------------------------
create table if not exists public.application_deliverables (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  application_id bigint not null references public.campaign_applications(id) on delete cascade,
  kind text,
  url text,
  spark_code text,
  publish_url text,
  status text not null default 'submitted' check (status in ('submitted','revision','approved','published')),
  feedback text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index if not exists application_deliverables_app on public.application_deliverables (application_id);

-- 5) E-posta kaydı (kime, ne zaman, hangi şablon) -----------------------------------------------
create table if not exists public.portal_email_log (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  influencer_id bigint references public.influencers(id) on delete set null,
  campaign_id bigint references public.campaigns(id) on delete set null,
  application_id bigint references public.campaign_applications(id) on delete set null,
  to_email text not null,
  template text not null,    -- invite / approved / rejected / waitlist / shipped ...
  subject text,
  status text not null default 'queued' check (status in ('queued','sent','failed')),
  error text,
  sent_by uuid,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists portal_email_log_influencer on public.portal_email_log (influencer_id, template);

-- 6) RLS ---------------------------------------------------------------------------------------
alter table public.campaigns enable row level security;
alter table public.campaign_applications enable row level security;
alter table public.application_deliverables enable row level security;
alter table public.portal_email_log enable row level security;

create or replace function public.is_portal_member(t uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists(select 1 from public.influencers
                where auth_user_id = auth.uid() and tenant_id = t and portal_status = 'active');
$$;

create policy campaigns_tenant on public.campaigns
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
create policy campaigns_portal_read on public.campaigns
  for select to authenticated using (status = 'open' and public.is_portal_member(tenant_id));

create policy campaign_applications_tenant on public.campaign_applications
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
create policy application_deliverables_tenant on public.application_deliverables
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
create policy portal_email_log_tenant on public.portal_email_log
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

-- 7) Portal fonksiyonları ----------------------------------------------------------------------

-- Giriş yapan kullanıcının kendi influencer kaydı (iç notlar hariç).
create or replace function public.portal_me()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'id', i.id, 'portal_status', i.portal_status, 'full_name', i.full_name, 'email', i.email,
    'phone', i.phone, 'ig_handle', i.ig_handle, 'tt_handle', i.tt_handle, 'yt_handle', i.yt_handle,
    'ig_followers', i.ig_followers, 'tt_followers', i.tt_followers, 'yt_followers', i.yt_followers,
    'content_types', i.content_types, 'skin_types', i.skin_types, 'hair_types', i.hair_types,
    'city', i.city, 'district', i.district, 'address', i.address,
    'kvkk_accepted_at', i.kvkk_accepted_at)
  from public.influencers i where i.auth_user_id = auth.uid() limit 1;
$$;

-- İlk girişte: doğrulanmış e-posta mevcut bir kayıtla eşleşiyorsa hesabı o kayda bağlar.
-- Dönen durum: active / pending / blocked / unregistered.
create or replace function public.portal_claim()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed timestamptz;
  v_row public.influencers%rowtype;
begin
  if v_uid is null then raise exception 'Oturum yok'; end if;

  select * into v_row from public.influencers where auth_user_id = v_uid limit 1;
  if found then return jsonb_build_object('status', v_row.portal_status, 'linked', false); end if;

  select lower(btrim(email)), email_confirmed_at into v_email, v_confirmed from auth.users where id = v_uid;
  if v_email is null or v_confirmed is null then return jsonb_build_object('status', 'unregistered'); end if;

  -- Aynı e-postayla birden çok kayıt olabilir: önce çalışılmış, sonra en güncel kayıt.
  select * into v_row from public.influencers
   where lower(btrim(email)) = v_email and auth_user_id is null
   order by coalesce(worked, false) desc, coalesce(edited_at, submitted_at) desc nulls last, id desc
   limit 1;
  if not found then return jsonb_build_object('status', 'unregistered'); end if;

  update public.influencers
     set auth_user_id = v_uid,
         portal_status = case when portal_status = 'none' then 'active' else portal_status end,
         portal_joined_at = coalesce(portal_joined_at, now())
   where id = v_row.id
   returning * into v_row;
  return jsonb_build_object('status', v_row.portal_status, 'linked', true);
end $$;

-- Listede olmayan kişi için yeni kayıt: 'pending' doğar, admin onaylayınca 'active' olur.
create or replace function public.portal_register(p jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed timestamptz;
  v_tenant uuid;
  v_n int;
begin
  if v_uid is null then raise exception 'Oturum yok'; end if;
  if exists(select 1 from public.influencers where auth_user_id = v_uid) then
    raise exception 'Bu hesap zaten kayıtlı';
  end if;
  if coalesce((p->>'kvkk')::boolean, false) is not true then
    raise exception 'Aydınlatma metni onayı gerekli';
  end if;
  if length(btrim(coalesce(p->>'full_name', ''))) < 3 then raise exception 'Ad soyad gerekli'; end if;

  select lower(btrim(email)), email_confirmed_at into v_email, v_confirmed from auth.users where id = v_uid;
  if v_email is null or v_confirmed is null then raise exception 'E-posta doğrulanmamış'; end if;

  select count(*), min(id::text)::uuid into v_n, v_tenant from public.tenants;
  if v_n <> 1 then raise exception 'Portal tek mağaza için yapılandırılmış'; end if;

  insert into public.influencers (
    tenant_id, submission_id, submitted_at, manual, auth_user_id, portal_status, portal_joined_at, kvkk_accepted_at,
    email, full_name, phone, ig_handle, tt_handle, yt_handle, content_types, skin_types, hair_types,
    city, district, address, message)
  values (
    v_tenant, 'portal-' || v_uid::text, now(), false, v_uid, 'pending', now(), now(),
    v_email, left(btrim(p->>'full_name'), 120), left(p->>'phone', 30),
    left(p->>'ig_handle', 60), left(p->>'tt_handle', 60), left(p->>'yt_handle', 60),
    left(p->>'content_types', 300), left(p->>'skin_types', 200), left(p->>'hair_types', 200),
    left(p->>'city', 60), left(p->>'district', 60), left(p->>'address', 500), left(p->>'message', 2000));
  return jsonb_build_object('status', 'pending');
end $$;

-- Profil güncelleme: yalnız influencer'ın kendi doldurduğu alanlar.
create or replace function public.portal_update_profile(p jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  update public.influencers i set
    full_name     = case when p ? 'full_name'     then left(btrim(p->>'full_name'), 120) else i.full_name end,
    phone         = case when p ? 'phone'         then left(p->>'phone', 30)           else i.phone end,
    ig_handle     = case when p ? 'ig_handle'     then left(p->>'ig_handle', 60)       else i.ig_handle end,
    tt_handle     = case when p ? 'tt_handle'     then left(p->>'tt_handle', 60)       else i.tt_handle end,
    yt_handle     = case when p ? 'yt_handle'     then left(p->>'yt_handle', 60)       else i.yt_handle end,
    content_types = case when p ? 'content_types' then left(p->>'content_types', 300)  else i.content_types end,
    skin_types    = case when p ? 'skin_types'    then left(p->>'skin_types', 200)     else i.skin_types end,
    hair_types    = case when p ? 'hair_types'    then left(p->>'hair_types', 200)     else i.hair_types end,
    city          = case when p ? 'city'          then left(p->>'city', 60)            else i.city end,
    district      = case when p ? 'district'      then left(p->>'district', 60)        else i.district end,
    address       = case when p ? 'address'       then left(p->>'address', 500)        else i.address end,
    kvkk_accepted_at = case when coalesce((p->>'kvkk')::boolean, false) then coalesce(i.kvkk_accepted_at, now())
                            else i.kvkk_accepted_at end
  where i.auth_user_id = auth.uid() and i.portal_status in ('active', 'pending');
  if not found then raise exception 'Profil bulunamadı'; end if;
  return public.portal_me();
end $$;

-- Projeye başvuru. Adres ve telefon başvuru anındaki haliyle kopyalanır.
create or replace function public.portal_apply(p_campaign bigint, p_note text default null)
returns bigint language plpgsql security definer set search_path to 'public' as $$
declare
  v_inf public.influencers%rowtype;
  v_c public.campaigns%rowtype;
  v_id bigint;
begin
  select * into v_inf from public.influencers where auth_user_id = auth.uid() and portal_status = 'active' limit 1;
  if not found then raise exception 'Başvuru için onaylı bir profil gerekli'; end if;

  select * into v_c from public.campaigns where id = p_campaign and tenant_id = v_inf.tenant_id;
  if not found or v_c.status <> 'open' then raise exception 'Bu proje başvuruya açık değil'; end if;
  if v_c.apply_deadline is not null and v_c.apply_deadline < (now() at time zone 'Europe/Istanbul')::date then
    raise exception 'Son başvuru tarihi geçti';
  end if;
  if length(btrim(coalesce(v_inf.address, ''))) < 10 then
    raise exception 'Başvurmadan önce profilinize teslimat adresi ekleyin';
  end if;
  if exists(select 1 from public.campaign_applications where campaign_id = v_c.id and influencer_id = v_inf.id) then
    raise exception 'Bu projeye zaten başvurdunuz';
  end if;

  insert into public.campaign_applications (
    tenant_id, campaign_id, influencer_id, note, address_snapshot, phone_snapshot, fee_amount, payment_status)
  values (
    v_inf.tenant_id, v_c.id, v_inf.id, left(p_note, 1000), v_inf.address, v_inf.phone,
    case when v_c.collab_type = 'paid' then v_c.fee_amount end,
    case when v_c.collab_type = 'paid' then 'pending' else 'none' end)
  returning id into v_id;
  return v_id;
end $$;

-- Kendi başvuruları (admin notu hariç).
create or replace function public.portal_my_applications()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'campaign_id', a.campaign_id, 'title', c.title, 'cover_image', c.cover_image,
    'collab_type', c.collab_type, 'status', a.status, 'note', a.note,
    'cargo_company', a.cargo_company, 'cargo_tracking', a.cargo_tracking,
    'shipped_at', a.shipped_at, 'delivered_at', a.delivered_at,
    'fee_amount', a.fee_amount, 'payment_status', a.payment_status,
    'delivery_days', c.delivery_days, 'created_at', a.created_at) order by a.created_at desc), '[]'::jsonb)
  from public.campaign_applications a
  join public.campaigns c on c.id = a.campaign_id
  join public.influencers i on i.id = a.influencer_id
  where i.auth_user_id = auth.uid();
$$;

-- Henüz karara bağlanmamış başvuruyu geri çekme.
create or replace function public.portal_withdraw(p_application bigint)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  update public.campaign_applications a set status = 'cancelled', updated_at = now()
   from public.influencers i
   where a.id = p_application and i.id = a.influencer_id and i.auth_user_id = auth.uid() and a.status = 'applied';
  if not found then raise exception 'Bu başvuru geri çekilemez'; end if;
end $$;

revoke execute on function
  public.is_portal_member(uuid), public.portal_me(), public.portal_claim(), public.portal_register(jsonb),
  public.portal_update_profile(jsonb), public.portal_apply(bigint, text), public.portal_my_applications(),
  public.portal_withdraw(bigint)
  from public, anon;
grant execute on function
  public.is_portal_member(uuid), public.portal_me(), public.portal_claim(), public.portal_register(jsonb),
  public.portal_update_profile(jsonb), public.portal_apply(bigint, text), public.portal_my_applications(),
  public.portal_withdraw(bigint)
  to authenticated;
