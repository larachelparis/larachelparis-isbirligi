-- Portal kayıt/profil formu, mineaderm.com/pages/isbirligi-talep-sayfasi formuyla aynı bilgileri toplar.
-- Yalnız ekleyici: 4 yeni sütun + portal_me / portal_register / portal_update_profile güncellemesi.

alter table public.influencers
  add column if not exists birthday date,
  add column if not exists has_affiliate boolean,          -- Trendyol / Hepsiburada affiliate anlaşması
  add column if not exists usage_permission text,          -- web sitesi, sosyal medya, pazaryeri kullanımı
  add column if not exists ads_permission text;            -- reklamlarda kullanım

create or replace function public.portal_int(t text)
returns integer language sql immutable as $$
  select nullif(left(regexp_replace(coalesce(t, ''), '\D', '', 'g'), 9), '')::integer;
$$;

create or replace function public.portal_date(t text)
returns date language plpgsql immutable as $$
begin
  if t ~ '^\d{4}-\d{2}-\d{2}$' then return t::date; end if;
  return null;
exception when others then return null;
end $$;

create or replace function public.portal_bool(t text)
returns boolean language sql immutable as $$
  select case lower(coalesce(t, '')) when 'evet' then true when 'true' then true
                                     when 'hayir' then false when 'false' then false else null end;
$$;

create or replace function public.portal_me()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'id', i.id, 'portal_status', i.portal_status, 'full_name', i.full_name, 'email', i.email,
    'phone', i.phone, 'ig_handle', i.ig_handle, 'tt_handle', i.tt_handle, 'yt_handle', i.yt_handle,
    'ig_followers', i.ig_followers, 'tt_followers', i.tt_followers, 'yt_followers', i.yt_followers,
    'content_types', i.content_types, 'skin_types', i.skin_types, 'hair_types', i.hair_types,
    'city', i.city, 'district', i.district, 'address', i.address,
    'birthday', i.birthday, 'has_affiliate', i.has_affiliate, 'experience', i.experience,
    'prev_brands', i.prev_brands, 'wanted_products', i.wanted_products, 'collab_model', i.collab_model,
    'usage_permission', i.usage_permission, 'ads_permission', i.ads_permission,
    'kvkk_accepted_at', i.kvkk_accepted_at)
  from public.influencers i where i.auth_user_id = auth.uid() limit 1;
$$;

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
    city, district, address, message,
    birthday, ig_followers, tt_followers, yt_followers, has_affiliate, experience,
    prev_brands, wanted_products, collab_model, usage_permission, ads_permission)
  values (
    v_tenant, 'portal-' || v_uid::text, now(), false, v_uid, 'pending', now(), now(),
    v_email, left(btrim(p->>'full_name'), 120), left(p->>'phone', 30),
    left(p->>'ig_handle', 60), left(p->>'tt_handle', 60), left(p->>'yt_handle', 60),
    left(p->>'content_types', 300), left(p->>'skin_types', 200), left(p->>'hair_types', 200),
    left(p->>'city', 60), left(p->>'district', 60), left(p->>'address', 500), left(p->>'message', 2000),
    public.portal_date(p->>'birthday'),
    public.portal_int(p->>'ig_followers'), public.portal_int(p->>'tt_followers'), public.portal_int(p->>'yt_followers'),
    public.portal_bool(p->>'has_affiliate'), public.portal_int(p->>'experience'),
    left(p->>'prev_brands', 500), left(p->>'wanted_products', 1000), left(p->>'collab_model', 300),
    left(p->>'usage_permission', 120), left(p->>'ads_permission', 120));
  return jsonb_build_object('status', 'pending');
end $$;

-- Takipçi sayıları: yalnız dolu gönderildiğinde yazılır (panelin çektiği istatistik boş değerle silinmesin).
create or replace function public.portal_update_profile(p jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  update public.influencers i set
    full_name     = case when p ? 'full_name' and length(btrim(coalesce(p->>'full_name', ''))) >= 3
                         then left(btrim(p->>'full_name'), 120) else i.full_name end,
    phone         = case when p ? 'phone'         then left(p->>'phone', 30)           else i.phone end,
    ig_handle     = case when p ? 'ig_handle'     then left(p->>'ig_handle', 60)       else i.ig_handle end,
    tt_handle     = case when p ? 'tt_handle'     then left(p->>'tt_handle', 60)       else i.tt_handle end,
    yt_handle     = case when p ? 'yt_handle'     then left(p->>'yt_handle', 60)       else i.yt_handle end,
    ig_followers  = coalesce(public.portal_int(p->>'ig_followers'), i.ig_followers),
    tt_followers  = coalesce(public.portal_int(p->>'tt_followers'), i.tt_followers),
    yt_followers  = coalesce(public.portal_int(p->>'yt_followers'), i.yt_followers),
    content_types = case when p ? 'content_types' then left(p->>'content_types', 300)  else i.content_types end,
    skin_types    = case when p ? 'skin_types'    then left(p->>'skin_types', 200)     else i.skin_types end,
    hair_types    = case when p ? 'hair_types'    then left(p->>'hair_types', 200)     else i.hair_types end,
    city          = case when p ? 'city'          then left(p->>'city', 60)            else i.city end,
    district      = case when p ? 'district'      then left(p->>'district', 60)        else i.district end,
    address       = case when p ? 'address'       then left(p->>'address', 500)        else i.address end,
    birthday      = case when p ? 'birthday'      then public.portal_date(p->>'birthday') else i.birthday end,
    has_affiliate = case when p ? 'has_affiliate' then public.portal_bool(p->>'has_affiliate') else i.has_affiliate end,
    experience    = case when p ? 'experience'    then public.portal_int(p->>'experience') else i.experience end,
    prev_brands   = case when p ? 'prev_brands'   then left(p->>'prev_brands', 500)    else i.prev_brands end,
    wanted_products = case when p ? 'wanted_products' then left(p->>'wanted_products', 1000) else i.wanted_products end,
    collab_model  = case when p ? 'collab_model'  then left(p->>'collab_model', 300)   else i.collab_model end,
    usage_permission = case when p ? 'usage_permission' then left(p->>'usage_permission', 120) else i.usage_permission end,
    ads_permission   = case when p ? 'ads_permission'   then left(p->>'ads_permission', 120)   else i.ads_permission end,
    kvkk_accepted_at = case when coalesce((p->>'kvkk')::boolean, false) then coalesce(i.kvkk_accepted_at, now())
                            else i.kvkk_accepted_at end
  where i.auth_user_id = auth.uid() and i.portal_status in ('active', 'pending');
  if not found then raise exception 'Profil bulunamadı'; end if;
  return public.portal_me();
end $$;
