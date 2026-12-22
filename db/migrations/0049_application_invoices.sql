-- Ücretli projelerde influencer faturası (PDF) — 2026-11-23.
-- Dosya 'application-files' bucket'ında <başvuru id>/fatura-... yoluyla durur (erişim 0047'deki kurallarla).
create table if not exists public.application_invoices (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  application_id bigint not null references public.campaign_applications(id) on delete cascade,
  path text not null unique,
  name text not null,
  size bigint,
  uploaded_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists application_invoices_app on public.application_invoices (application_id, id);
alter table public.application_invoices enable row level security;
drop policy if exists application_invoices_tenant on public.application_invoices;
create policy application_invoices_tenant on public.application_invoices
  for all to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

-- Influencer faturayı yükledikten sonra kaydeder. Yalnız ücretli projede, PDF, en çok 10 MB.
create or replace function public.portal_add_invoice(p_application bigint, p_path text, p_name text)
returns bigint language plpgsql security definer set search_path to 'public' as $$
declare
  v_app public.campaign_applications%rowtype;
  v_collab text;
  v_meta jsonb;
  v_id bigint;
begin
  select a.* into v_app
    from public.campaign_applications a
    join public.influencers i on i.id = a.influencer_id
   where a.id = p_application and i.auth_user_id = auth.uid() and i.portal_status = 'active';
  if not found then raise exception 'Başvuru bulunamadı'; end if;
  select collab_type into v_collab from public.campaigns where id = v_app.campaign_id;
  if v_collab <> 'paid' then raise exception 'Fatura yalnız ücretli projelerde yüklenir'; end if;
  if v_app.status in ('cancelled', 'rejected') then raise exception 'Bu başvuruya fatura yüklenemez'; end if;
  if split_part(p_path, '/', 1) <> v_app.id::text then raise exception 'Geçersiz dosya'; end if;
  select metadata into v_meta from storage.objects where bucket_id = 'application-files' and name = p_path;
  if v_meta is null then raise exception 'Dosya yüklenmemiş'; end if;
  if coalesce(v_meta->>'mimetype', '') <> 'application/pdf' then raise exception 'Fatura PDF olmalı'; end if;
  if coalesce((v_meta->>'size')::bigint, 0) > 10485760 then raise exception 'Fatura en çok 10 MB olabilir'; end if;
  if (select count(*) from public.application_invoices where application_id = v_app.id) >= 10 then
    raise exception 'Bu başvuruya en çok 10 fatura yüklenebilir';
  end if;
  insert into public.application_invoices (tenant_id, application_id, path, name, size, uploaded_by)
  values (v_app.tenant_id, v_app.id, p_path, left(coalesce(nullif(btrim(p_name), ''), 'fatura.pdf'), 200),
          (v_meta->>'size')::bigint, auth.uid())
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.portal_add_invoice(bigint, text, text) from public, anon;
grant execute on function public.portal_add_invoice(bigint, text, text) to authenticated;

-- Kendi başvuruları + mesaj sayıları + faturalar.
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
                where m.application_id = a.id and m.sender = 'admin' and m.read_at is null),
    'invoices', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'path', v.path, 'name', v.name,
                                                              'size', v.size, 'created_at', v.created_at) order by v.id)
                            from public.application_invoices v where v.application_id = a.id), '[]'::jsonb)
  ) order by a.created_at desc), '[]'::jsonb)
  from public.campaign_applications a
  join public.campaigns c on c.id = a.campaign_id
  join public.influencers i on i.id = a.influencer_id
  where i.auth_user_id = auth.uid();
$$;
