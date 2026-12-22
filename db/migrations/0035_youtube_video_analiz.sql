-- 0035 — YouTube video analizi (Faz 1: metadata + GEO skoru)
-- Standart: 04-Projects/youtube-tr/strategy/VIDEO-DEGERLENDIRME-STANDARDI.md v3.0
--
-- FAZ 1 kapsami: Data API v3 (sadece API anahtari) ile alinabilen veriler.
--   -> B2 paket / B3 aciklama / B4 kismi / B5 hijyen  = 60 puan  (B1 performans YOK)
--   -> C1 kismi / C2 / C4 kismi                        = GEO skoru
-- FAZ 2 (OAuth + Analytics API) acildiginda: yt_video_metrics dolar, B1 devreye girer,
--   skor 100 uzerinden hesaplanir. Sema simdiden buna hazir.
--
-- NOT: Bu modul YALNIZCA OKUR. YouTube'a otomatik baslik/aciklama yazmaz.

-- 1) Izlenen kanallar (kendi kanalimiz + ileride rakipler)
create table if not exists public.yt_channels (
  tenant_id            uuid not null references public.tenants(id),
  channel_id           text not null,              -- UC...
  handle               text,                       -- @mineadermcosmetics
  title                text,
  is_own               boolean default false,      -- true ise Analytics API (Faz 2) kapsaminda
  uploads_playlist_id  text,                       -- UU... — kota tasarruflu kesif icin
  subscriber_count     bigint,
  video_count          int,
  view_count           bigint,
  synced_at            timestamptz,
  primary key (tenant_id, channel_id)
);

-- 2) Video ana kaydi (Data API'den)
create table if not exists public.yt_videos (
  tenant_id       uuid not null references public.tenants(id),
  video_id        text not null,                   -- 11 karakter
  channel_id      text not null,
  published_at    timestamptz,
  title           text,
  description     text,
  tags            text[],
  duration_sec    int,
  is_short        boolean,                         -- <= 180 sn
  thumbnail_url   text,
  has_caption     boolean,                         -- contentDetails.caption (SADECE var/yok)
  caption_verified boolean default false,          -- elle mi duzeltilmis? OAuth gerekir -> Faz 2
  playlist_ids    text[],
  view_count      bigint,
  like_count      bigint,
  comment_count   bigint,
  -- API'den ALINAMAYAN alanlar (panelden elle girilir)
  has_end_screen  boolean,
  has_card        boolean,
  pinned_comment  text,
  has_spoken_cta  boolean,
  manual_note     text,
  fetched_at      timestamptz default now(),
  primary key (tenant_id, video_id)
);

-- 3) Performans metrikleri — FAZ 2 (Analytics API / OAuth). Faz 1'de bos kalir.
create table if not exists public.yt_video_metrics (
  tenant_id             uuid not null references public.tenants(id),
  video_id              text not null,
  window_days           int not null,              -- 7 | 28 | 90
  impressions           bigint,
  ctr                   numeric,                   -- %
  avg_view_pct          numeric,                   -- %
  avg_view_dur_sec      int,
  retention_30s_pct     numeric,
  traffic_search_pct    numeric,
  traffic_suggested_pct numeric,
  traffic_browse_pct    numeric,
  traffic_external_pct  numeric,
  measured_at           timestamptz default now(),
  primary key (tenant_id, video_id, window_days)
);

-- 4) Skor calistirmalari (gecmis korunur -> duzeltme oncesi/sonrasi karsilastirilabilir)
create table if not exists public.yt_video_scores (
  id               bigserial primary key,
  tenant_id        uuid not null references public.tenants(id),
  video_id         text not null,
  scored_at        timestamptz default now(),
  scoring_version  text not null default 'standart-3.0',
  run_type         text not null default 'ilk',    -- ilk | 7gun | 28gun | manuel
  -- YouTube skoru
  score_raw        int,                            -- toplanan ham puan
  score_max        int,                            -- ulasilabilir azami (Faz 1'de 60)
  score_pct        int,                            -- 0-100'e normalize (siralamada bu kullanilir)
  b1_performans    int, b2_paket int, b3_aciklama int, b4_oturum int, b5_hijyen int,
  -- GEO skoru
  geo_raw          int, geo_max int, geo_pct int,
  c1_transkript    int, c2_yapi int, c3_site int, c4_otorite int,
  -- bayraklar
  risk_clickbait   boolean default false,          -- vaat tutarliligi = 0 -> politika riski
  has_analytics    boolean default false,          -- B1 hesaplanabildi mi
  ai_used          boolean default false,          -- LLM gecisi calisti mi
  ai_summary       text                            -- 2-3 cumlelik genel degerlendirme
);

-- 5) Kriter bazli bulgular — panelde "neden bu puan" ve "nasil duzeltilir"
create table if not exists public.yt_score_findings (
  id          bigserial primary key,
  score_id    bigint not null references public.yt_video_scores(id) on delete cascade,
  tenant_id   uuid not null references public.tenants(id),
  block       text not null,                       -- B2 | B3 | B4 | B5 | C1 | C2 | C4
  criterion   text not null,                       -- makine adi: baslik_uzunluk
  label       text not null,                       -- ekranda gorunen ad
  points      int not null default 0,
  points_max  int not null,
  verdict     text not null,                       -- gecti | kismi | kaldi | olculemedi
  reason      text,                                -- tek cumle gerekce
  fix_hint    text,                                -- somut duzeltme onerisi
  source      text not null default 'kod'          -- kod | ai | manuel
);

create index if not exists yt_videos_kanal_idx on public.yt_videos (tenant_id, channel_id, published_at desc);
create index if not exists yt_scores_video_idx on public.yt_video_scores (tenant_id, video_id, scored_at desc);
create index if not exists yt_findings_score_idx on public.yt_score_findings (score_id);

-- RLS (panelin genel deseni: is_tenant_member)
alter table public.yt_channels       enable row level security;
alter table public.yt_videos         enable row level security;
alter table public.yt_video_metrics  enable row level security;
alter table public.yt_video_scores   enable row level security;
alter table public.yt_score_findings enable row level security;

drop policy if exists yt_channels_tenant on public.yt_channels;
drop policy if exists yt_videos_tenant on public.yt_videos;
drop policy if exists yt_video_metrics_tenant on public.yt_video_metrics;
drop policy if exists yt_video_scores_tenant on public.yt_video_scores;
drop policy if exists yt_score_findings_tenant on public.yt_score_findings;

create policy yt_channels_tenant       on public.yt_channels       for all using (is_tenant_member(tenant_id));
create policy yt_videos_tenant         on public.yt_videos         for all using (is_tenant_member(tenant_id));
create policy yt_video_metrics_tenant  on public.yt_video_metrics  for all using (is_tenant_member(tenant_id));
create policy yt_video_scores_tenant   on public.yt_video_scores   for all using (is_tenant_member(tenant_id));
create policy yt_score_findings_tenant on public.yt_score_findings for all using (is_tenant_member(tenant_id));
