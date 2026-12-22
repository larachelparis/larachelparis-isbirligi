-- Paket C: doğrudan teklif, karşılama mesajı, influencer bildirimleri.
-- Hiçbiri e-posta göndermez. Mesajlar ve bildirimler yalnız portalda görünür.

-- 1) Doğrudan teklif: panel bir kişiyi projeye davet eder ("offered"); kişi portalda kabul/ret eder.
alter table public.campaign_applications drop constraint if exists campaign_applications_status_check;
alter table public.campaign_applications add constraint campaign_applications_status_check check (status in (
  'offered','applied','approved','waitlist','rejected','shipped','delivered',
  'content_submitted','revision','content_approved','published','completed','cancelled'));
alter table public.campaign_applications
  add column if not exists offered_at timestamptz,
  add column if not exists responded_at timestamptz,
  add column if not exists welcome_sent_at timestamptz;

-- 2) Karşılama mesajı: başvuru onaylanınca yazışmaya otomatik düşen proje mesajı ({ad}, {proje}).
alter table public.campaigns add column if not exists welcome_message text;

-- Teklif edilen proje kapalı da olsa (yalnız davetli) teklif alan kişi proje sayfasını görebilsin.
create or replace function public.portal_has_application(p_campaign bigint)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists(select 1 from public.campaign_applications a join public.influencers i on i.id = a.influencer_id
                 where a.campaign_id = p_campaign and i.auth_user_id = auth.uid());
$$;
revoke execute on function public.portal_has_application(bigint) from public, anon;
grant execute on function public.portal_has_application(bigint) to authenticated;

drop policy if exists campaigns_portal_read on public.campaigns;
create policy campaigns_portal_read on public.campaigns for select to authenticated
  using ((status = 'open' and public.is_portal_member(tenant_id))
         or (status <> 'draft' and public.portal_has_application(id)));

-- 3) Influencer bildirimleri (portal zili).
create table if not exists public.influencer_notifications (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  influencer_id bigint not null references public.influencers(id) on delete cascade,
  application_id bigint references public.campaign_applications(id) on delete cascade,
  campaign_id bigint references public.campaigns(id) on delete cascade,
  kind text not null check (kind in ('offer', 'status', 'message')),
  status text,
  title text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists influencer_notifications_inf on public.influencer_notifications (influencer_id, id desc);
alter table public.influencer_notifications enable row level security;
drop policy if exists influencer_notifications_tenant on public.influencer_notifications;
create policy influencer_notifications_tenant on public.influencer_notifications for all to authenticated
  using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

-- Karşılama mesajı: durum "approved"a geçerken bir kez yazışmaya eklenir.
create or replace function public.application_welcome()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare
  v_msg text;
  v_title text;
  v_name text;
begin
  if new.status = 'approved' and old.status is distinct from 'approved' and new.welcome_sent_at is null then
    select c.welcome_message, c.title into v_msg, v_title from public.campaigns c where c.id = new.campaign_id;
    if length(btrim(coalesce(v_msg, ''))) > 0 then
      select split_part(btrim(coalesce(i.full_name, '')), ' ', 1) into v_name from public.influencers i where i.id = new.influencer_id;
      v_msg := replace(replace(v_msg, '{ad}', coalesce(nullif(v_name, ''), 'merhaba')), '{proje}', coalesce(v_title, ''));
      insert into public.application_messages (tenant_id, application_id, sender, body)
      values (new.tenant_id, new.id, 'admin', left(btrim(v_msg), 4000));
      new.welcome_sent_at := now();
    end if;
  end if;
  return new;
end $$;
drop trigger if exists application_welcome on public.campaign_applications;
create trigger application_welcome before update of status on public.campaign_applications
  for each row execute function public.application_welcome();

-- Durum değişikliği ve teklif bildirimi.
create or replace function public.application_notify()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare
  v_title text;
begin
  select title into v_title from public.campaigns where id = new.campaign_id;
  if tg_op = 'INSERT' then
    if new.status = 'offered' then
      insert into public.influencer_notifications (tenant_id, influencer_id, application_id, campaign_id, kind, status, title)
      values (new.tenant_id, new.influencer_id, new.id, new.campaign_id, 'offer', new.status, v_title);
    end if;
  elsif new.status is distinct from old.status
        and old.status <> 'offered'  -- teklifi kişinin kendisi yanıtladı
        and new.status in ('approved','waitlist','rejected','shipped','delivered','revision','content_approved','published','completed') then
    insert into public.influencer_notifications (tenant_id, influencer_id, application_id, campaign_id, kind, status, title)
    values (new.tenant_id, new.influencer_id, new.id, new.campaign_id, 'status', new.status, v_title);
  end if;
  return null;
end $$;
drop trigger if exists application_notify on public.campaign_applications;
create trigger application_notify after insert or update of status on public.campaign_applications
  for each row execute function public.application_notify();

-- Panelden gelen mesaj bildirimi; aynı başvuruda okunmamış mesaj/teklif bildirimi varsa yenisi açılmaz.
create or replace function public.application_message_notify()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare
  v_app public.campaign_applications%rowtype;
begin
  if new.sender <> 'admin' then return null; end if;
  select * into v_app from public.campaign_applications where id = new.application_id;
  if not found then return null; end if;
  if exists(select 1 from public.influencer_notifications n
             where n.application_id = v_app.id and n.kind in ('message', 'offer') and n.read_at is null) then
    return null;
  end if;
  insert into public.influencer_notifications (tenant_id, influencer_id, application_id, campaign_id, kind, title)
  select v_app.tenant_id, v_app.influencer_id, v_app.id, v_app.campaign_id, 'message', c.title
    from public.campaigns c where c.id = v_app.campaign_id;
  return null;
end $$;
drop trigger if exists application_message_notify on public.application_messages;
create trigger application_message_notify after insert on public.application_messages
  for each row execute function public.application_message_notify();

-- 4) Portal RPC'leri.
create or replace function public.portal_notifications(p_limit int default 40)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(x order by (x->>'id')::bigint desc), '[]'::jsonb) from (
    select jsonb_build_object('id', n.id, 'kind', n.kind, 'status', n.status, 'title', n.title,
                              'application_id', n.application_id, 'campaign_id', n.campaign_id,
                              'created_at', n.created_at, 'read_at', n.read_at) as x
      from public.influencer_notifications n
      join public.influencers i on i.id = n.influencer_id
     where i.auth_user_id = auth.uid()
     order by n.id desc
     limit least(greatest(coalesce(p_limit, 40), 1), 100)) s;
$$;

create or replace function public.portal_notification_count()
returns int language sql stable security definer set search_path to 'public' as $$
  select count(*)::int from public.influencer_notifications n
    join public.influencers i on i.id = n.influencer_id
   where i.auth_user_id = auth.uid() and n.read_at is null;
$$;

create or replace function public.portal_notifications_read()
returns void language sql security definer set search_path to 'public' as $$
  update public.influencer_notifications n set read_at = now()
    from public.influencers i
   where i.id = n.influencer_id and i.auth_user_id = auth.uid() and n.read_at is null;
$$;

-- Teklif yanıtı: kabul → onaylı başvuru (adres/telefon o anki haliyle kopyalanır), ret → iptal.
create or replace function public.portal_respond_offer(p_application bigint, p_accept boolean, p_note text default null)
returns text language plpgsql security definer set search_path to 'public' as $$
declare
  v_app public.campaign_applications%rowtype;
  v_inf public.influencers%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select a.* into v_app from public.campaign_applications a join public.influencers i on i.id = a.influencer_id
   where a.id = p_application and i.auth_user_id = auth.uid() and i.portal_status = 'active';
  if not found then raise exception 'Teklif bulunamadı'; end if;
  if v_app.status <> 'offered' then raise exception 'Bu teklif zaten yanıtlandı'; end if;
  select * into v_inf from public.influencers where id = v_app.influencer_id;

  if p_accept then
    if length(btrim(coalesce(v_inf.address, ''))) < 10 then
      raise exception 'Kabul etmeden önce profiline teslimat adresi ekle';
    end if;
    update public.campaign_applications
       set status = 'approved', decided_at = now(), responded_at = now(), updated_at = now(),
           address_snapshot = v_inf.address, phone_snapshot = v_inf.phone,
           note = coalesce(note, left(v_note, 1000))
     where id = v_app.id;
  else
    update public.campaign_applications
       set status = 'cancelled', responded_at = now(), updated_at = now(), note = coalesce(note, left(v_note, 1000))
     where id = v_app.id;
  end if;
  if v_note is not null then
    insert into public.application_messages (tenant_id, application_id, sender, body, sent_by)
    values (v_app.tenant_id, v_app.id, 'influencer', left(v_note, 2000), auth.uid());
  end if;
  return case when p_accept then 'approved' else 'cancelled' end;
end $$;

-- Kendi başvuruları: teklif alanları ve teslim süresi eklendi (0049 tanımının genişletilmiş hali).
create or replace function public.portal_my_applications()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'campaign_id', a.campaign_id, 'title', c.title, 'cover_image', c.cover_image,
    'collab_type', c.collab_type, 'status', a.status, 'note', a.note,
    'cargo_company', a.cargo_company, 'cargo_tracking', a.cargo_tracking,
    'shipped_at', a.shipped_at, 'delivered_at', a.delivered_at,
    'fee_amount', a.fee_amount, 'payment_status', a.payment_status,
    'delivery_days', c.delivery_days, 'created_at', a.created_at,
    'offered_at', a.offered_at, 'responded_at', a.responded_at,
    'message_count', (select count(*) from public.application_messages m where m.application_id = a.id),
    'unread', (select count(*) from public.application_messages m
                where m.application_id = a.id and m.sender = 'admin' and m.read_at is null),
    'invoices', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'path', v.path, 'name', v.name,
                                                              'size', v.size, 'created_at', v.created_at) order by v.id)
                            from public.application_invoices v where v.application_id = a.id), '[]'::jsonb)
  ) order by coalesce(a.offered_at, a.created_at) desc), '[]'::jsonb)
  from public.campaign_applications a
  join public.campaigns c on c.id = a.campaign_id
  join public.influencers i on i.id = a.influencer_id
  where i.auth_user_id = auth.uid();
$$;

revoke execute on function public.portal_notifications(int), public.portal_notification_count(),
  public.portal_notifications_read(), public.portal_respond_offer(bigint, boolean, text) from public, anon;
grant execute on function public.portal_notifications(int), public.portal_notification_count(),
  public.portal_notifications_read(), public.portal_respond_offer(bigint, boolean, text) to authenticated;
