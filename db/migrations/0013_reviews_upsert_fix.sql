-- FIX: sync_ty_reviews.py POST /reviews?on_conflict=... HTTP 400 veriyordu.
-- Sebep: reviews_tenant_source_review_id_uq PARTIAL index'ti (WHERE review_id IS NOT NULL);
-- PostgREST/Postgres ON CONFLICT çıkarımı partial index'i kullanamaz (42P10 -> 400).
-- Çözüm: tam (koşulsuz) unique index. NULL review_id satırları (panel Excel geçmişi)
-- NULLS DISTINCT gereği birbiriyle çakışmaz; non-null tekrarları zaten yoktu.
-- MCP migration olarak uygulandı (2026-07-09).
drop index if exists public.reviews_tenant_source_review_id_uq;
create unique index reviews_tenant_source_review_id_uq on public.reviews (tenant_id, source, review_id);
