-- Run once in Supabase SQL Editor after checking for duplicate normalized phone numbers.
-- If the DO block raises an exception, resolve the duplicate records before continuing.
do $$
begin
  if exists (
    select 1
    from public.customers
    group by phone_normalized
    having count(*) > 1
  ) then
    raise exception 'Duplicate normalized phone numbers exist. Resolve them before creating the unique index.';
  end if;
end $$;

create unique index if not exists customers_phone_normalized_unique
on public.customers (phone_normalized);
