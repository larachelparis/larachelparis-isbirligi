# La Rachel Paris iş birliği

- `portal/`: influencer portalı (isbirligi.larachelparis.com). Vercel kök dizini `portal`, env: `NEXT_PUBLIC_BRAND=larachel`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- `web/`: yönetim paneli (yonetim.larachelparis.com). Vercel kök dizini `web`, env: `NEXT_PUBLIC_BRAND=larachel`, `NEXT_PUBLIC_PANEL_MODE=influencer`, Supabase URL ve anon key.
- `db/migrations/`: Supabase şeması, sırayla uygulanır.
