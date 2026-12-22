-- Entegrasyon ayarları: API anahtarları + hesap bilgileri firmaya özel tek yerde.
-- Yeni firma kurulumunda (örn. larachelparis) panel /ayarlar sayfasından doldurulur,
-- oradan .env çıktısı üretilir. Tenant'sız: her firma kendi bağımsız deployment'ında çalışır.
-- DİKKAT: SIR içerir — anon okuma politikası YOK, sadece authenticated.
create table public.integration_settings (
  key text primary key,             -- env değişken adı (örn. TRENDYOL_API_KEY)
  value text not null default '',
  updated_at timestamptz default now()
);
alter table public.integration_settings enable row level security;
create policy integration_settings_auth on public.integration_settings
  for all to authenticated using (true) with check (true);
