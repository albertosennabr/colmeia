alter table privado.colmeia_inscricoes
  add column conta_id uuid references auth.users(id) on delete set null,
  add column checkout_url text;

create function privado.colmeia_sessao_valida()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from auth.users u join auth.sessions s on s.user_id=u.id
    where u.id=auth.uid() and s.id::text=auth.jwt()->>'session_id'
      and u.email_confirmed_at is not null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until < now()));
$$;

create function privado.colmeia_equipe()
returns boolean language sql stable security definer set search_path = '' as $$
  select privado.colmeia_sessao_valida() and exists(select 1 from auth.users u
    where u.id=auth.uid() and lower(u.email) in ('alberto.senna@gmail.com','xamanizando@gmail.com'));
$$;

create function privado.colmeia_tem_ciclo(ciclo bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select privado.colmeia_equipe() or (privado.colmeia_sessao_valida() and exists(
    select 1 from privado.colmeia_inscricoes i where i.conta_id=auth.uid()
      and i.confirmado_em is not null and (ciclo is null or i.ciclo_id=ciclo)));
$$;

create or replace function privado.colmeia_acesso_permitido()
returns boolean language sql stable security definer set search_path = '' as $$
  select privado.colmeia_tem_ciclo(null);
$$;

revoke all on function privado.colmeia_sessao_valida(), privado.colmeia_equipe(), privado.colmeia_tem_ciclo(bigint) from public;
grant execute on function privado.colmeia_tem_ciclo(bigint) to authenticated;

alter policy colmeia_pre_lancamento_equipe on public.ciclos using (privado.colmeia_tem_ciclo(id));
alter policy colmeia_pre_lancamento_equipe on public.rodas using (privado.colmeia_tem_ciclo(ciclo_id));
alter policy colmeia_pre_lancamento_equipe on public.conteudos using (privado.colmeia_tem_ciclo(ciclo_id));
alter policy colmeia_pre_lancamento_equipe on storage.objects using (
  bucket_id <> 'biblioteca' or privado.colmeia_equipe() or exists(
    select 1 from public.conteudos c where c.arquivo=objects.name
  )
);
grant execute on function privado.colmeia_equipe() to authenticated;

create function public.colmeia_checkout(conta uuid, iniciar boolean)
returns setof jsonb language plpgsql security definer set search_path = '' as $$
declare
  pessoa auth.users%rowtype;
  oferta record;
  ciclo_iniciado bigint;
begin
  select * into pessoa from auth.users u where u.id=conta
    and u.email_confirmed_at is not null and u.deleted_at is null
    and (u.banned_until is null or u.banned_until < now());
  if not found then return; end if;

  if iniciar then
    select o.ciclo_id, o.valor_centavos, c.vagas into oferta
    from privado.colmeia_ofertas o join public.ciclos c on c.id=o.ciclo_id
    where o.aberta and c.status='inscricoes' and o.valor_centavos=54800
    for update of o;
    if not found then return; end if;
    ciclo_iniciado := oferta.ciclo_id;

    if oferta.vagas is not null and not exists(
      select 1 from privado.colmeia_inscricoes i where i.ciclo_id=oferta.ciclo_id and i.conta_id=conta
    ) and (select count(*) from privado.colmeia_inscricoes i
      where i.ciclo_id=oferta.ciclo_id and i.conta_id is not null) >= oferta.vagas then
      return;
    end if;

    if not exists(select 1 from privado.colmeia_inscricoes i where i.ciclo_id=ciclo_iniciado and i.conta_id=conta) then
    insert into privado.colmeia_inscricoes as i (ciclo_id, nome, email, valor_centavos, conta_id)
    values (oferta.ciclo_id, left(coalesce(nullif(btrim(pessoa.raw_user_meta_data->>'nome'),''),split_part(pessoa.email,'@',1)),100),
      lower(pessoa.email), oferta.valor_centavos, conta)
    on conflict (ciclo_id,email) do update
      set conta_id=excluded.conta_id, nome=excluded.nome, valor_centavos=excluded.valor_centavos
      where i.conta_id is null and i.ordem_mercado_pago is null and i.confirmado_em is null;
    end if;
  end if;

  return query select jsonb_build_object(
    'referencia',i.referencia_checkout,'email',i.email,'titulo',c.titulo,'valor',i.valor_centavos,
    'ordem',i.ordem_mercado_pago,'url',i.checkout_url,'confirmado',i.confirmado_em is not null
  ) from privado.colmeia_inscricoes i join public.ciclos c on c.id=i.ciclo_id
  where i.conta_id=conta and (not iniciar or i.ciclo_id=ciclo_iniciado)
  order by i.id desc limit 1;
end;
$$;

create unique index colmeia_conta_por_ciclo on privado.colmeia_inscricoes(ciclo_id,conta_id);

create function public.colmeia_salvar_checkout(checkout uuid, ordem text, url text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.colmeia_vincular_ordem(checkout,ordem) then return false; end if;
  update privado.colmeia_inscricoes i set checkout_url=url where i.referencia_checkout=checkout;
  return found;
end;
$$;

create function public.colmeia_liberar_matricula(checkout uuid, ordem text, valor integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare matricula privado.colmeia_inscricoes%rowtype;
begin
  select * into matricula from privado.colmeia_inscricoes i
    where i.referencia_checkout=checkout and i.conta_id is not null for update;
  if not found or not public.colmeia_registrar_pagamento_verificado(checkout,ordem,valor) then
    return false;
  end if;
  insert into public.perfis(id,nome,email)
  values(matricula.conta_id,matricula.nome,matricula.email)
  on conflict(id) do nothing;
  return true;
end;
$$;

revoke all on function public.colmeia_checkout(uuid,boolean), public.colmeia_salvar_checkout(uuid,text,text),
  public.colmeia_liberar_matricula(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.colmeia_checkout(uuid,boolean), public.colmeia_salvar_checkout(uuid,text,text),
  public.colmeia_liberar_matricula(uuid,text,integer) to service_role;

create or replace function privado.eh_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select privado.colmeia_equipe() and coalesce(
    (select p.admin from public.perfis p where p.id=auth.uid()), false);
$$;
