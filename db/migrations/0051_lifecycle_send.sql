-- Müşteri yaşam döngüsü — Faz 1-3 (2026-11-25).
-- Faz 1: takvimde atla / ertele.  Faz 2: Shopify Messaging göndericisi (etiket + metafield köprüsü), gönderim kaydı.
-- Faz 3: ikinci sipariş flow'u (önerilen ürün), kontrol grubu ölçümü (holdout ayrı durum).

-- Kuyruk: yeni flow + durumlar + gönderim alanları
alter table public.lc_queue drop constraint if exists lc_queue_flow_check;
alter table public.lc_queue add constraint lc_queue_flow_check
  check (flow in ('replenish_1', 'replenish_2', 'second_order', 'winback'));
alter table public.lc_queue drop constraint if exists lc_queue_status_check;
alter table public.lc_queue add constraint lc_queue_status_check
  check (status in ('planned', 'no_consent', 'suppressed', 'holdout', 'skipped', 'failed',
                    'sent', 'converted', 'expired', 'cancelled'));
alter table public.lc_queue add column if not exists postponed_from date;      -- panelden ertelendiyse eski tarih
alter table public.lc_queue add column if not exists discount_code text;
alter table public.lc_queue add column if not exists error text;

-- Genel ayar: ikinci sipariş flow'u + pilot listesi
alter table public.lc_settings add column if not exists second_order_enabled boolean not null default false;
alter table public.lc_settings add column if not exists second_order_days int not null default 14
  check (second_order_days between 5 and 60);
alter table public.lc_settings add column if not exists pilot_emails text;   -- doluysa YALNIZ bu e-postalara gider (virgülle)
alter table public.lc_settings add column if not exists code_days int not null default 14
  check (code_days between 3 and 60);                                       -- kişiye özel indirim kodu geçerliliği

-- Ürün: ikinci siparişte en sık alınan "sonraki ürün"
alter table public.lc_product_cycles add column if not exists next_product_id text;
alter table public.lc_product_cycles add column if not exists next_product_title text;
alter table public.lc_product_cycles add column if not exists next_pairs int not null default 0;

-- Gönderim kaydı (Shopify'a yazılan her etiket)
create table if not exists public.lc_messages (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  queue_id bigint references public.lc_queue(id) on delete set null,
  customer_id text not null,
  product_id text,
  flow text not null,
  channel text not null default 'email',
  tag text,
  discount_code text,
  status text not null default 'tagged' check (status in ('tagged', 'failed')),
  error text,
  created_at timestamptz not null default now(),
  untagged_at timestamptz
);
create index if not exists lc_messages_cust on public.lc_messages (tenant_id, customer_id, created_at desc);
create index if not exists lc_messages_open on public.lc_messages (tenant_id, status, untagged_at);

alter table public.lc_messages enable row level security;
drop policy if exists lc_messages_owner on public.lc_messages;
create policy lc_messages_owner on public.lc_messages for all to authenticated
  using (public.is_panel_owner() and public.is_tenant_member(tenant_id))
  with check (public.is_panel_owner() and public.is_tenant_member(tenant_id));
