-- İçerik Fırsatları: soru durum takibi (Öneri/Eklendi/İptal). MCP migration olarak uygulandı (2026-07-07).
alter table public.serp_questions add column status text default 'Öneri';
create unique index if not exists serp_questions_uq on public.serp_questions (tenant_id, keyword, question);
