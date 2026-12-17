create table privado.colmeia_portugal (
  id bigint generated always as identity primary key,
  ciclo_id bigint not null check (ciclo_id = 1),
  nome text not null check (length(nome) between 2 and 100),
  email text not null check (length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  criado_em timestamptz not null default now(),
  confirmado_em timestamptz,
  confirmado_por uuid,
  unique(ciclo_id,email)
);
alter table privado.colmeia_portugal enable row level security;
revoke all on privado.colmeia_portugal from public,anon,authenticated;

create function public.colmeia_solicitar_portugal(ciclo bigint, nome text, email text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if ciclo is distinct from 1 or not exists(select 1 from public.colmeia_oferta_publica() where ciclo_id=ciclo) then
    raise exception 'Oferta indisponível';
  end if;
  insert into privado.colmeia_portugal(ciclo_id,nome,email)
  values (ciclo,trim(nome),lower(trim(email))) on conflict do nothing;
end;
$$;

create function public.colmeia_listar_portugal()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if privado.eh_admin() is not true then raise insufficient_privilege; end if;
  return (select coalesce(jsonb_agg(to_jsonb(p)-'confirmado_por' order by p.criado_em desc),'[]'::jsonb) from privado.colmeia_portugal p);
end;
$$;

create function public.colmeia_confirmar_portugal(pedido bigint)
returns void language plpgsql security definer set search_path='' as $$
begin
  if privado.eh_admin() is not true then raise insufficient_privilege; end if;
  update privado.colmeia_portugal set confirmado_em=now(), confirmado_por=auth.uid()
    where id=pedido and confirmado_em is null;
  if not found then raise exception 'Pedido indisponível'; end if;
end;
$$;
revoke execute on function public.colmeia_solicitar_portugal(bigint,text,text),public.colmeia_listar_portugal(),public.colmeia_confirmar_portugal(bigint) from public,anon,authenticated;
grant execute on function public.colmeia_solicitar_portugal(bigint,text,text) to anon,authenticated;
grant execute on function public.colmeia_listar_portugal(),public.colmeia_confirmar_portugal(bigint) to authenticated;
