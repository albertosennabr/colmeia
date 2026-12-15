create table privado.colmeia_enderecos (
  conta_id uuid primary key references auth.users(id) on delete cascade,
  pais text not null check (pais in ('BR', 'PT')),
  endereco text not null check (length(endereco) between 3 and 160),
  cidade text not null check (length(cidade) between 2 and 100),
  codigo_postal text not null check (length(codigo_postal) between 4 and 12)
);
alter table privado.colmeia_enderecos enable row level security;
revoke all on privado.colmeia_enderecos from public, anon, authenticated;

create function public.colmeia_tem_endereco()
returns boolean language sql stable security definer set search_path = '' as $$
  select privado.colmeia_sessao_valida() and exists (
    select 1 from privado.colmeia_enderecos e where e.conta_id = auth.uid()
  );
$$;

create function public.colmeia_salvar_endereco(pais text, endereco text, cidade text, codigo_postal text, cpf text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not privado.colmeia_sessao_valida() then raise insufficient_privilege; end if;
  if pais = 'BR' then
    if nullif(cpf, '') is not null then
      perform public.colmeia_salvar_documento(cpf);
    elsif not public.colmeia_tem_documento() then
      raise exception 'CPF obrigatório' using errcode = '22023';
    end if;
  end if;
  insert into privado.colmeia_enderecos (conta_id, pais, endereco, cidade, codigo_postal)
    values (auth.uid(), pais, trim(endereco), trim(cidade), trim(codigo_postal))
    on conflict (conta_id) do update set pais = excluded.pais, endereco = excluded.endereco,
      cidade = excluded.cidade, codigo_postal = excluded.codigo_postal;
end;
$$;
revoke all on function public.colmeia_tem_endereco(), public.colmeia_salvar_endereco(text,text,text,text,text) from public, anon;
grant execute on function public.colmeia_tem_endereco(), public.colmeia_salvar_endereco(text,text,text,text,text) to authenticated;
