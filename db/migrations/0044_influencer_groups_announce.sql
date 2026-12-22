-- Influencer grupları + proje duyuru e-postası (2026-11-21). Yalnız ekleyici; mevcut veriye dokunmaz.
--
--   * influencer_groups: kriter (jsonb) saklanır, üyeler her açılışta/gönderimde yeniden hesaplanır.
--     member_count yalnız kaydedildiği andaki sayıdır (bilgi amaçlı).
--   * influencer_group_members: kritere ek elle eklenen ('include') / kriterde olsa da çıkarılan ('exclude') kişiler.
--   * portal_email_log: grup + toplu gönderim kimliği + sağlayıcı kimliği sütunları ve
--     "aynı proje aynı adrese ikinci kez gitmez" tekil indeksi.
--   * influencers: e-posta izni (email_opt_out) + kişiye özel çıkış anahtarı (unsubscribe_token).
--   * Erişim: panel tablolarında is_tenant_member(tenant_id) (0042 ile aynı desen). Portal hesapları göremez.

-- 1) influencers: e-postadan çıkış ---------------------------------------------------------------
alter table public.influencers
  add column if not exists email_opt_out boolean not null default false,
  add column if not exists email_opt_out_at timestamptz,
  add column if not exists unsubscribe_token uuid not null default gen_random_uuid();

create unique index if not exists influencers_unsubscribe_token on public.influencers (unsubscribe_token);

-- 2) Gruplar -------------------------------------------------------------------------------------
create table if not exists public.influencer_groups (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  note text,
  criteria jsonb not null default '{}',
  member_count int not null default 0,       -- kaydedildiği andaki kişi sayısı
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists influencer_groups_name on public.influencer_groups (tenant_id, lower(btrim(name)));

create table if not exists public.influencer_group_members (
  group_id bigint not null references public.influencer_groups(id) on delete cascade,
  influencer_id bigint not null references public.influencers(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  mode text not null check (mode in ('include','exclude')),
  created_at timestamptz not null default now(),
  primary key (group_id, influencer_id)
);

alter table public.influencer_groups enable row level security;
alter table public.influencer_group_members enable row level security;

drop policy if exists influencer_groups_tenant on public.influencer_groups;
create policy influencer_groups_tenant on public.influencer_groups
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
drop policy if exists influencer_group_members_tenant on public.influencer_group_members;
create policy influencer_group_members_tenant on public.influencer_group_members
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

-- 3) E-posta kaydı: duyuru alanları + mükerrer engeli -------------------------------------------
alter table public.portal_email_log
  add column if not exists group_id bigint references public.influencer_groups(id) on delete set null,
  add column if not exists batch_id uuid,          -- aynı "Gönder" onayının satırları
  add column if not exists provider_id text;       -- Resend e-posta kimliği

-- Bir proje duyurusu bir adrese yalnız bir kez gider. 'failed' satırlar engel sayılmaz (yeniden denenebilir).
-- Adres üzerinden: aynı e-postayla birden çok influencer kaydı olabiliyor.
create unique index if not exists portal_email_log_announce_once
  on public.portal_email_log (campaign_id, lower(btrim(to_email)))
  where template = 'campaign_announce' and status in ('queued','sent');
create index if not exists portal_email_log_campaign on public.portal_email_log (campaign_id, template);

-- Başvuru işlem e-postaları ("onaylandı", "kargoya verildi") bir başvuru için tür başına yalnız bir kez gider
-- ('failed' yeniden denenebilir).
create unique index if not exists portal_email_log_application_once
  on public.portal_email_log (application_id, template)
  where template in ('application_approved','application_shipped') and status in ('queued','sent');

-- Gönderimden hemen önce çağrılır: alıcıları 'queued' olarak ayırır, yalnız AYRILABİLENLERİ döner.
-- Daha önce gönderilmiş / kuyruktaki adresler sessizce atlanır (on conflict do nothing).
-- security invoker: RLS geçerli, yalnız panel üyesi yazabilir.
create or replace function public.claim_campaign_announce(
  p_campaign bigint, p_group bigint, p_batch uuid, p_subject text, p_recipients jsonb)
returns table (id bigint, influencer_id bigint, to_email text)
language sql security invoker set search_path to 'public' as $$
  insert into public.portal_email_log
    (tenant_id, influencer_id, campaign_id, group_id, batch_id, to_email, template, subject, status, sent_by)
  select c.tenant_id, (r->>'influencer_id')::bigint, c.id, p_group, p_batch,
         lower(btrim(r->>'email')), 'campaign_announce', p_subject, 'queued', auth.uid()
    from public.campaigns c, jsonb_array_elements(p_recipients) r
   where c.id = p_campaign and c.status = 'open' and nullif(btrim(r->>'email'), '') is not null
  on conflict do nothing
  returning portal_email_log.id, portal_email_log.influencer_id, portal_email_log.to_email;
$$;
revoke execute on function public.claim_campaign_announce(bigint, bigint, uuid, text, jsonb) from public, anon;
grant execute on function public.claim_campaign_announce(bigint, bigint, uuid, text, jsonb) to authenticated;

-- 4) Portal: e-postadaki "almak istemiyorum" bağlantısı ------------------------------------------
-- Girişsiz çağrılır; anahtar tahmin edilemez (uuid). Aynı adresi taşıyan tüm kayıtları kapatır.
create or replace function public.portal_unsubscribe(p_token uuid)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare
  v_email text;
  v_tenant uuid;
begin
  if p_token is null then return false; end if;
  select lower(btrim(email)), tenant_id into v_email, v_tenant
    from public.influencers where unsubscribe_token = p_token limit 1;
  if not found then return false; end if;
  update public.influencers
     set email_opt_out = true, email_opt_out_at = coalesce(email_opt_out_at, now())
   where unsubscribe_token = p_token
      or (v_email is not null and v_email <> '' and tenant_id = v_tenant and lower(btrim(email)) = v_email);
  return true;
end $$;
revoke execute on function public.portal_unsubscribe(uuid) from public;
grant execute on function public.portal_unsubscribe(uuid) to anon, authenticated;
