-- Aethra Community: rode isto uma vez no Supabase (SQL Editor → New query → Run).
-- Cria a tabela dos itens, o bucket de arquivos e as regras de acesso:
--   * qualquer um (site, launcher e jogo) lê e baixa;
--   * publicar exige login (Google) e cada um só apaga o que publicou;
--   * até 20 publicações por hora por conta; arquivos até 20 MB.

create table if not exists public.items (
  id          uuid primary key default gen_random_uuid(),
  type        text not null check (type in ('config', 'texture')),
  name        text not null check (char_length(name) between 1 and 40),
  description text not null default '' check (char_length(description) <= 300),
  author      text not null check (author ~ '^[A-Za-z0-9_]{1,16}$'),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  file_path   text not null,
  icon_path   text,
  size        integer not null default 0 check (size between 0 and 20971520),
  downloads   integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists items_type_created on public.items (type, created_at desc);
create index if not exists items_type_downloads on public.items (type, downloads desc);

alter table public.items enable row level security;
grant usage on schema public to anon, authenticated;
grant select on public.items to anon, authenticated;
grant insert (id, type, name, description, author, file_path, icon_path, size), delete on public.items to authenticated;

drop policy if exists "itens: todos leem" on public.items;
create policy "itens: todos leem" on public.items for select to anon, authenticated using (true);

drop policy if exists "itens: logado publica" on public.items;
create policy "itens: logado publica" on public.items for insert to authenticated
  with check (
    user_id = auth.uid()
    and downloads = 0
    and file_path like auth.uid()::text || '/%'
    and (icon_path is null or icon_path like auth.uid()::text || '/%')
  );

drop policy if exists "itens: dono apaga" on public.items;
create policy "itens: dono apaga" on public.items for delete to authenticated using (user_id = auth.uid());
-- sem política de update: ninguém altera itens; o contador de downloads usa a função abaixo.

-- limite: 20 publicações por hora por conta
create or replace function public.items_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.items where user_id = new.user_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Limite de 20 publicações por hora.';
  end if;
  return new;
end $$;
drop trigger if exists items_rate_limit on public.items;
create trigger items_rate_limit before insert on public.items for each row execute function public.items_rate_limit();

-- +1 download (chamado pelo site, launcher e jogo)
create or replace function public.count_download(item uuid) returns void
language sql security definer set search_path = public as $$
  update public.items set downloads = downloads + 1 where id = item;
$$;
revoke all on function public.count_download(uuid) from public;
grant execute on function public.count_download(uuid) to anon, authenticated;

-- bucket público de arquivos (zip, json e ícone png), até 20 MB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community', 'community', true, 20971520, array['application/zip', 'application/x-zip-compressed', 'application/json', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "community: logado envia na sua pasta" on storage.objects;
create policy "community: logado envia na sua pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'community' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "community: dono apaga" on storage.objects;
create policy "community: dono apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'community' and (storage.foldername(name))[1] = auth.uid()::text);

-- apagar pelo storage também exige poder "ver" o próprio arquivo
drop policy if exists "community: dono vê" on storage.objects;
create policy "community: dono vê" on storage.objects for select to authenticated
  using (bucket_id = 'community' and (storage.foldername(name))[1] = auth.uid()::text);
