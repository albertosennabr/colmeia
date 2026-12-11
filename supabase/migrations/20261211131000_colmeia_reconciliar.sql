alter table privado.colmeia_inscricoes add column proxima_consulta timestamptz not null default now();

create function public.colmeia_checkout_pendentes()
returns setof jsonb language sql security definer set search_path='' as $$
  with lote as (
    select i.id from privado.colmeia_inscricoes i where i.conta_id is not null
      and i.confirmado_em is null and i.ordem_mercado_pago is not null
      and i.proxima_consulta<=now()
    order by i.proxima_consulta,i.id
    limit 8 for update skip locked
  )
  update privado.colmeia_inscricoes i
    set proxima_consulta=now()+interval '5 minutes'
    from lote where i.id=lote.id
    returning jsonb_build_object('referencia',i.referencia_checkout,'ordem',i.ordem_mercado_pago,'valor',i.valor_centavos);
$$;

create function privado.colmeia_checkout_acordar()
returns void language plpgsql security definer set search_path='' as $$
declare segredo text;
begin
  if not exists(select 1 from privado.colmeia_inscricoes i where i.conta_id is not null
    and i.confirmado_em is null and i.ordem_mercado_pago is not null and i.proxima_consulta<=now()) then
    return;
  end if;
  select decrypted_secret::jsonb->>'cron' into segredo from vault.decrypted_secrets
    where name='polinizando_mp_producao';
  if segredo is null then return; end if;
  perform net.http_post(
    url:='https://frqvfqomrpqlmibcwicp.supabase.co/functions/v1/colmeia-mercado-pago/reconciliar',
    headers:=jsonb_build_object('Authorization','Bearer '||segredo,'Content-Type','application/json'),
    body:='{}'::jsonb, timeout_milliseconds:=45000);
end;
$$;
revoke all on function public.colmeia_checkout_pendentes(), privado.colmeia_checkout_acordar() from public,anon,authenticated;
grant execute on function public.colmeia_checkout_pendentes() to service_role;
select cron.schedule('colmeia-mp-reconciliar','* * * * *','select privado.colmeia_checkout_acordar();');
