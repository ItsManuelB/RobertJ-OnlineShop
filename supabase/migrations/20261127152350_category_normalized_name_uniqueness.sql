-- Prevent case-insensitive duplicate category names even when requests race.
-- Whitespace normalization is deliberately limited to ASCII space, tab, LF,
-- CR, form feed, and vertical tab. Application input cleanup uses this same
-- set; case comparison is database-authoritative via PostgreSQL lower().
-- Do not alter existing names or product-category relationships. If legacy
-- duplicates exist after normalization, stop so an administrator can choose
-- how to resolve them before this migration is applied.
do $$
begin
  if exists (
    select 1
    from public.categories
    group by lower(btrim(regexp_replace(name, E'[ \t\n\r\f\013]+', ' ', 'g'), E' \t\n\r\f\013'))
    having count(*) > 1
  ) then
    raise exception 'Cannot add normalized category-name uniqueness: existing categories contain duplicate names after case and whitespace normalization. Resolve these manually before applying this migration.';
  end if;
end;
$$;

create unique index categories_normalized_name_key
  on public.categories (
    lower(btrim(regexp_replace(name, E'[ \t\n\r\f\013]+', ' ', 'g'), E' \t\n\r\f\013'))
  );

comment on index public.categories_normalized_name_key is
  'Enforces database-locale case-insensitive uniqueness after collapsing ASCII space, tab, LF, CR, form feed, and vertical tab; preserves existing category and product rows.';
