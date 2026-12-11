create function public.colmeia_preparar_checkout(conta uuid, iniciar boolean, prova text)
returns setof jsonb language plpgsql security definer set search_path = '' as $$
declare
  pessoa auth.users%rowtype;
  oferta record;
  ciclo_iniciado bigint;
begin
  select * into pessoa from auth.users u where u.id=conta
    and u.deleted_at is null and (
      (prova is null and u.email_confirmed_at is not null)
      or (iniciar and prova ~ '^[0-9a-f-]{36}$'
        and u.created_at > now() - interval '30 minutes'
        and u.raw_user_meta_data->'origem_cadastro_colmeia' = 'true'::jsonb
        and u.raw_user_meta_data->>'prova_checkout' = encode(sha256(convert_to(prova,'UTF8')),'hex'))
    )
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
revoke all on function public.colmeia_preparar_checkout(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.colmeia_preparar_checkout(uuid,boolean,text) to service_role;
