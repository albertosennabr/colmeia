-- Somente e-mails transacionais de novos pedidos Mercado Pago / futuras aprovações.
-- Nenhum envio retroativo; não modifica avisos ou permissões da equipe.
create table polinizando_privado.emails_comprador (
 id uuid primary key default gen_random_uuid(),
 pedido_id uuid not null references polinizando_privado.pedidos(id),
 tipo text not null check(tipo in ('pedido','pagamento')),
 email text not null, dados jsonb not null,
 criado_em timestamptz not null default now(),
 estado text not null default 'pendente' check(estado in ('pendente','processando','enviado','cancelado','falhou')),
 tentativas integer not null default 0, proxima_tentativa timestamptz not null default now(),
 reservado_em timestamptz, lease uuid, enviado_em timestamptz, provedor_id text,
 unique(pedido_id,tipo)
);
alter table polinizando_privado.emails_comprador enable row level security;
revoke all on polinizando_privado.emails_comprador from public,anon,authenticated;
create index emails_comprador_fila on polinizando_privado.emails_comprador(estado,proxima_tentativa);

create function polinizando_privado.enfileirar_email_comprador() returns trigger
language plpgsql security definer set search_path='' as $$
declare resumo jsonb;
begin
 if new.pagina<>'caminho-da-beleza' or new.provedor<>'mercado_pago' then return new;end if;
 resumo:=jsonb_build_object('nome',new.nome,'quantidade',new.quantidade,'unitario',new.unitario_centavos,'frete',new.frete_centavos,'total',new.total_centavos);
 if tg_op='INSERT' then
  insert into polinizando_privado.emails_comprador(pedido_id,tipo,email,dados)
  values(new.id,'pedido',new.email,resumo) on conflict(pedido_id,tipo) do nothing;
 end if;
 if new.pagamento_status='pago' and (tg_op='INSERT' or old.pagamento_status is distinct from 'pago') then
  insert into polinizando_privado.emails_comprador(pedido_id,tipo,email,dados)
  values(new.id,'pagamento',new.email,resumo) on conflict(pedido_id,tipo) do nothing;
 end if;
 return new;
end;$$;
revoke all on function polinizando_privado.enfileirar_email_comprador() from public,anon,authenticated;
create trigger email_comprador after insert or update of pagamento_status on polinizando_privado.pedidos
for each row execute function polinizando_privado.enfileirar_email_comprador();

create function polinizando_privado.emails_comprador_reservar() returns jsonb
language plpgsql security definer set search_path='' as $$
declare resultado jsonb;
begin
 perform inscricoes_privado.exigir_servico_avisos();
 update polinizando_privado.emails_comprador a set estado='cancelado',lease=null
 where a.estado in ('pendente','processando') and not exists(
  select 1 from polinizando_privado.pedidos p where p.id=a.pedido_id and p.excluido_em is null
  and p.acompanhamento_status<>'cancelado' and p.email=a.email and (a.tipo='pedido' or p.pagamento_status='pago'));
 update polinizando_privado.emails_comprador set estado='falhou',lease=null
 where estado in ('pendente','processando') and
 (criado_em<now()-interval '23 hours' or (tentativas>=6 and reservado_em<now()-interval '10 minutes'));
 with escolhidos as (
  select a.id from polinizando_privado.emails_comprador a
  where a.tentativas<6 and a.criado_em>now()-interval '23 hours'
  and ((a.estado='pendente' and a.proxima_tentativa<=now()) or (a.estado='processando' and a.reservado_em<now()-interval '10 minutes'))
  and (a.tipo='pedido' or not exists(select 1 from polinizando_privado.emails_comprador anterior
    where anterior.pedido_id=a.pedido_id and anterior.tipo='pedido' and anterior.estado in ('pendente','processando')))
  order by a.criado_em,a.id for update skip locked limit 6
 ), reservados as (
  update polinizando_privado.emails_comprador a set estado='processando',lease=gen_random_uuid(),reservado_em=now(),tentativas=tentativas+1
  from escolhidos e where a.id=e.id returning a.*
 ) select coalesce(jsonb_agg(jsonb_build_object('id',id,'pedido_id',pedido_id,'tipo',tipo,'email',email,'dados',dados,'criado_em',criado_em,'lease',lease)),'[]'::jsonb)
 into resultado from reservados;
 return resultado;
end;$$;

create function polinizando_privado.email_comprador_validar(p_id uuid,p_lease uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 perform inscricoes_privado.exigir_servico_avisos();
 update polinizando_privado.emails_comprador a set estado='cancelado',lease=null
 where a.id=p_id and a.lease=p_lease and a.estado='processando' and not exists(
  select 1 from polinizando_privado.pedidos p where p.id=a.pedido_id and p.excluido_em is null
  and p.acompanhamento_status<>'cancelado' and p.email=a.email and (a.tipo='pedido' or p.pagamento_status='pago'));
 return exists(select 1 from polinizando_privado.emails_comprador where id=p_id and lease=p_lease and estado='processando');
end;$$;

create function polinizando_privado.email_comprador_concluir(p_id uuid,p_lease uuid,p_sucesso boolean,p_provedor_id text) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform inscricoes_privado.exigir_servico_avisos();
 update polinizando_privado.emails_comprador set
 estado=case when p_sucesso then 'enviado' when tentativas>=6 then 'falhou' else 'pendente' end,
 enviado_em=case when p_sucesso then now() else null end,
 provedor_id=case when p_sucesso then left(p_provedor_id,100) else null end,
 proxima_tentativa=now()+make_interval(mins=>least(60,tentativas*5)),lease=null
 where id=p_id and lease=p_lease and estado='processando';
end;$$;

create function public.caminho_emails_comprador_reservar() returns jsonb language sql security invoker set search_path='' as $$select polinizando_privado.emails_comprador_reservar()$$;
create function public.caminho_email_comprador_validar(p_id uuid,p_lease uuid) returns boolean language sql security invoker set search_path='' as $$select polinizando_privado.email_comprador_validar(p_id,p_lease)$$;
create function public.caminho_email_comprador_concluir(p_id uuid,p_lease uuid,p_sucesso boolean,p_provedor_id text) returns void language sql security invoker set search_path='' as $$select polinizando_privado.email_comprador_concluir(p_id,p_lease,p_sucesso,p_provedor_id)$$;
revoke all on function polinizando_privado.emails_comprador_reservar(),polinizando_privado.email_comprador_validar(uuid,uuid),polinizando_privado.email_comprador_concluir(uuid,uuid,boolean,text),public.caminho_emails_comprador_reservar(),public.caminho_email_comprador_validar(uuid,uuid),public.caminho_email_comprador_concluir(uuid,uuid,boolean,text) from public,anon,authenticated;
grant execute on function polinizando_privado.emails_comprador_reservar(),polinizando_privado.email_comprador_validar(uuid,uuid),polinizando_privado.email_comprador_concluir(uuid,uuid,boolean,text),public.caminho_emails_comprador_reservar(),public.caminho_email_comprador_validar(uuid,uuid),public.caminho_email_comprador_concluir(uuid,uuid,boolean,text) to service_role;
notify pgrst,'reload schema';
