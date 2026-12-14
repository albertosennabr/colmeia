create table privado.colmeia_convites (
  codigo uuid primary key default gen_random_uuid(),
  ciclo_id bigint not null references public.ciclos(id) on delete cascade,
  email text not null,
  expira_em timestamptz not null default (now() + interval '30 days'),
  conta_id uuid references auth.users(id) on delete cascade,
  unique (ciclo_id, email)
);

alter table privado.colmeia_convites enable row level security;
revoke all on privado.colmeia_convites from public, anon, authenticated;

create function public.colmeia_criar_convite(ciclo bigint, destinataria text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  endereco text := lower(trim(destinataria));
  convite uuid;
begin
  if not privado.eh_admin() then
    raise exception 'Acesso restrito à administração';
  end if;
  if endereco is null or length(endereco) > 254 or endereco !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Informe um e-mail válido';
  end if;
  insert into privado.colmeia_convites as c (ciclo_id, email)
  values (ciclo, endereco)
  on conflict (ciclo_id, email) do update
    set codigo = excluded.codigo, expira_em = excluded.expira_em
    where c.conta_id is null
  returning c.codigo into convite;
  return convite;
end;
$$;

create function public.colmeia_resgatar_convite(convite uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  pessoa auth.users%rowtype;
begin
  if not privado.colmeia_sessao_valida() then return false; end if;
  select * into pessoa from auth.users where id = auth.uid();

  update privado.colmeia_convites c
    set conta_id = pessoa.id
    where c.codigo = convite and c.email = lower(pessoa.email)
      and (c.conta_id = pessoa.id or (c.conta_id is null and c.expira_em > now()));
  if not found then return false; end if;

  insert into public.perfis (id, nome, email)
  values (pessoa.id, left(coalesce(nullif(trim(pessoa.raw_user_meta_data->>'nome'), ''), split_part(pessoa.email, '@', 1)), 60), pessoa.email)
  on conflict (id) do nothing;
  return true;
end;
$$;

create function public.colmeia_revogar_convite(ciclo bigint, destinataria text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not privado.eh_admin() then
    raise exception 'Acesso restrito à administração';
  end if;
  update privado.colmeia_convites c set expira_em = now()
  where c.ciclo_id = ciclo and c.email = lower(trim(destinataria))
    and c.conta_id is null and c.expira_em > now();
  return found;
end;
$$;

create or replace function privado.colmeia_tem_ciclo(ciclo bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select privado.colmeia_equipe() or (privado.colmeia_sessao_valida() and (
    exists (select 1 from privado.colmeia_inscricoes i where i.conta_id = auth.uid()
      and i.confirmado_em is not null and (ciclo is null or i.ciclo_id = ciclo))
    or exists (select 1 from privado.colmeia_convites c where c.conta_id = auth.uid()
      and (ciclo is null or c.ciclo_id = ciclo))
  ));
$$;

revoke all on function public.colmeia_criar_convite(bigint,text), public.colmeia_resgatar_convite(uuid), public.colmeia_revogar_convite(bigint,text) from public, anon;
grant execute on function public.colmeia_criar_convite(bigint,text), public.colmeia_resgatar_convite(uuid), public.colmeia_revogar_convite(bigint,text) to authenticated;
