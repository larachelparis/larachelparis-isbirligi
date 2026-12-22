-- Başvuru mesajlaşması (panel ↔ influencer) — 2026-11-23. Yalnız ekleme; mevcut veriye dokunmaz.
--
-- Her başvurunun kendi yazışması var. Panel tabloya doğrudan erişir (is_tenant_member);
-- influencer yalnız kendi başvurusunun mesajlarını portal_* fonksiyonlarıyla okur/yazar.
-- Mesaj göndermek e-posta tetiklemez; e-posta bildirimi panelde ayrı, onaylı adımdır.

create table if not exists public.application_messages (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  application_id bigint not null references public.campaign_applications(id) on delete cascade,
  sender text not null check (sender in ('admin', 'influencer')),
  body text not null check (length(btrim(body)) between 1 and 4000),
  sent_by uuid,                 -- panel kullanıcısı ya da influencer'ın auth kullanıcısı
  created_at timestamptz not null default now(),
  read_at timestamptz           -- karşı taraf okuduğunda dolar
);
create index if not exists application_messages_app on public.application_messages (application_id, id);
create index if not exists application_messages_unread_admin on public.application_messages (tenant_id)
  where sender = 'influencer' and read_at is null;

alter table public.application_messages enable row level security;
drop policy if exists application_messages_tenant on public.application_messages;
create policy application_messages_tenant on public.application_messages
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

-- Bir başvurunun yazışması; panelden gelen okunmamış mesajları okundu işaretler.
create or replace function public.portal_messages(p_application bigint)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_app bigint;
begin
  select a.id into v_app
    from public.campaign_applications a
    join public.influencers i on i.id = a.influencer_id
   where a.id = p_application and i.auth_user_id = auth.uid();
  if v_app is null then raise exception 'Başvuru bulunamadı'; end if;

  update public.application_messages set read_at = now()
   where application_id = v_app and sender = 'admin' and read_at is null;

  return coalesce((
    select jsonb_agg(jsonb_build_object('id', m.id, 'sender', m.sender, 'body', m.body, 'created_at', m.created_at)
                     order by m.id)
      from public.application_messages m where m.application_id = v_app), '[]'::jsonb);
end $$;

-- Influencer'dan mesaj. Geri çekilmiş başvuruya yazılamaz; kısa sürede yığılmayı engeller.
create or replace function public.portal_send_message(p_application bigint, p_body text)
returns bigint language plpgsql security definer set search_path to 'public' as $$
declare
  v_app public.campaign_applications%rowtype;
  v_body text := btrim(coalesce(p_body, ''));
  v_id bigint;
begin
  select a.* into v_app
    from public.campaign_applications a
    join public.influencers i on i.id = a.influencer_id
   where a.id = p_application and i.auth_user_id = auth.uid() and i.portal_status = 'active';
  if not found then raise exception 'Başvuru bulunamadı'; end if;
  if v_app.status = 'cancelled' then raise exception 'Geri çekilmiş başvuruya mesaj yazılamaz'; end if;
  if length(v_body) = 0 then raise exception 'Mesaj boş olamaz'; end if;
  if length(v_body) > 2000 then raise exception 'Mesaj en fazla 2000 karakter olabilir'; end if;
  if (select count(*) from public.application_messages
       where application_id = v_app.id and sender = 'influencer' and created_at > now() - interval '10 minutes') >= 15 then
    raise exception 'Çok sık mesaj gönderildi, biraz sonra tekrar dene';
  end if;

  insert into public.application_messages (tenant_id, application_id, sender, body, sent_by)
  values (v_app.tenant_id, v_app.id, 'influencer', v_body, auth.uid())
  returning id into v_id;
  return v_id;
end $$;

-- Kendi başvuruları (admin notu hariç) + mesaj sayıları. 0042'deki tanımın genişletilmiş hali.
create or replace function public.portal_my_applications()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'campaign_id', a.campaign_id, 'title', c.title, 'cover_image', c.cover_image,
    'collab_type', c.collab_type, 'status', a.status, 'note', a.note,
    'cargo_company', a.cargo_company, 'cargo_tracking', a.cargo_tracking,
    'shipped_at', a.shipped_at, 'delivered_at', a.delivered_at,
    'fee_amount', a.fee_amount, 'payment_status', a.payment_status,
    'delivery_days', c.delivery_days, 'created_at', a.created_at,
    'message_count', (select count(*) from public.application_messages m where m.application_id = a.id),
    'unread', (select count(*) from public.application_messages m
                where m.application_id = a.id and m.sender = 'admin' and m.read_at is null)
  ) order by a.created_at desc), '[]'::jsonb)
  from public.campaign_applications a
  join public.campaigns c on c.id = a.campaign_id
  join public.influencers i on i.id = a.influencer_id
  where i.auth_user_id = auth.uid();
$$;

-- Menüdeki rozet için: panelden gelen okunmamış mesaj sayısı.
create or replace function public.portal_unread_count()
returns int language sql stable security definer set search_path to 'public' as $$
  select count(*)::int
    from public.application_messages m
    join public.campaign_applications a on a.id = m.application_id
    join public.influencers i on i.id = a.influencer_id
   where i.auth_user_id = auth.uid() and m.sender = 'admin' and m.read_at is null;
$$;

revoke execute on function
  public.portal_messages(bigint), public.portal_send_message(bigint, text), public.portal_unread_count()
  from public, anon;
grant execute on function
  public.portal_messages(bigint), public.portal_send_message(bigint, text), public.portal_unread_count()
  to authenticated;
