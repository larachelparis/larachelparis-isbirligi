-- 0057: "Portal açıldı" duyuru e-postası (projeye bağlı değil).
-- portal_email_log'a template = 'portal_launch' satırları yazılır; bir adrese yalnız bir kez gider
-- ('failed' satırlar engel sayılmaz, yeniden denenebilir). Deneme gönderimi 'portal_launch_test'.

create unique index if not exists portal_email_log_launch_once
  on public.portal_email_log (lower(btrim(to_email)))
  where template = 'portal_launch' and status in ('queued', 'sent');

-- Gönderimden hemen önce: alıcıları 'queued' ayırır, yalnız ayrılabilenleri döner.
-- security invoker: RLS geçerli, yalnız panel üyesi yazabilir.
create or replace function public.claim_portal_launch(p_batch uuid, p_subject text, p_recipients jsonb)
returns table (id bigint, influencer_id bigint, to_email text)
language sql security invoker set search_path to 'public' as $$
  insert into public.portal_email_log
    (tenant_id, influencer_id, batch_id, to_email, template, subject, status, sent_by)
  select i.tenant_id, i.id, p_batch, lower(btrim(r->>'email')), 'portal_launch', p_subject, 'queued', auth.uid()
    from jsonb_array_elements(p_recipients) r
    join public.influencers i on i.id = (r->>'influencer_id')::bigint
   where nullif(btrim(r->>'email'), '') is not null
  on conflict do nothing
  returning portal_email_log.id, portal_email_log.influencer_id, portal_email_log.to_email;
$$;
revoke execute on function public.claim_portal_launch(uuid, text, jsonb) from public, anon;
grant execute on function public.claim_portal_launch(uuid, text, jsonb) to authenticated;
