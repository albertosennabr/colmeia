create table privado.colmeia_documentos (
  user_id uuid primary key references auth.users(id) on delete cascade,
  cpf text not null check (cpf ~ '^[0-9]{11}$')
);

alter table privado.colmeia_documentos enable row level security;
revoke all on privado.colmeia_documentos from public, anon, authenticated;

create function public.colmeia_tem_documento()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from privado.colmeia_documentos where user_id = auth.uid());
$$;

create function public.colmeia_salvar_documento(documento text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  usuaria uuid := auth.uid();
  soma integer;
begin
  if not exists (
    select 1 from auth.users u where u.id = usuaria and u.email_confirmed_at is not null
      and u.raw_user_meta_data->'origem_cadastro_colmeia' = 'true'::jsonb
  ) then
    raise exception 'Confirme o cadastro da Colmeia.' using errcode = '42501';
  end if;
  if documento is null or documento !~ '^[0-9]{11}$'
    or documento = repeat(left(documento, 1), 11) then
    raise exception 'CPF inválido.' using errcode = '22023';
  end if;
  for fim in 9..10 loop
    select sum(substr(documento, pos, 1)::integer * (fim + 2 - pos)) into soma
      from generate_series(1, fim) as pos;
    if substr(documento, fim + 1, 1)::integer <> ((soma * 10) % 11) % 10 then
      raise exception 'CPF inválido.' using errcode = '22023';
    end if;
  end loop;
  insert into privado.colmeia_documentos (user_id, cpf) values (usuaria, documento)
    on conflict (user_id) do update set cpf = excluded.cpf;
end;
$$;

revoke all on function public.colmeia_tem_documento(), public.colmeia_salvar_documento(text)
  from public, anon, authenticated;
grant execute on function public.colmeia_tem_documento(), public.colmeia_salvar_documento(text)
  to authenticated;
