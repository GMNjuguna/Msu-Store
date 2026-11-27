-- Msu Store — allow anyone (including guests) to submit a support ticket.
-- Run after 0004_security_support.sql.
--
-- Why: the browser used to INSERT and then SELECT the generated reference.
-- Guests have no SELECT policy on support_tickets (by design, for privacy),
-- so PostgREST rejected the request. This SECURITY DEFINER function inserts
-- and returns only the new reference, without exposing anyone's tickets.

create or replace function public.submit_support_ticket(
  p_name text,
  p_email text,
  p_topic text,
  p_message text,
  p_attachment text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reference text;
begin
  p_name := btrim(coalesce(p_name, ''));
  p_email := lower(btrim(coalesce(p_email, '')));
  p_message := btrim(coalesce(p_message, ''));

  if char_length(p_name) < 2 or char_length(p_name) > 80 then
    raise exception 'Enter your name';
  end if;
  if char_length(p_email) > 200 or p_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Enter a valid email address';
  end if;
  if p_topic not in ('account', 'listing', 'safety', 'bug', 'other') then
    raise exception 'Choose a topic';
  end if;
  if char_length(p_message) < 5 or char_length(p_message) > 3000 then
    raise exception 'Tell us a little more (5-3000 characters)';
  end if;

  insert into public.support_tickets (user_id, name, email, topic, message, attachment)
  values (
    auth.uid(), p_name, p_email, p_topic, p_message,
    nullif(btrim(coalesce(p_attachment, '')), '')
  )
  returning reference into v_reference;

  return v_reference;
end;
$$;

revoke all on function public.submit_support_ticket(text, text, text, text, text) from public, anon;
grant execute on function public.submit_support_ticket(text, text, text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
