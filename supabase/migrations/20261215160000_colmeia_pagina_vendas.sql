create table privado.colmeia_pagina_vendas (
  id boolean primary key default true check (id),
  rascunho jsonb not null default '{}'::jsonb,
  publicado jsonb not null default '{}'::jsonb,
  revisao integer not null default 0
);
alter table privado.colmeia_pagina_vendas enable row level security;
revoke all on privado.colmeia_pagina_vendas from public, anon, authenticated;
insert into privado.colmeia_pagina_vendas default values;

create function public.colmeia_pagina_publicada()
returns jsonb language sql stable security definer set search_path = '' as $$
  select publicado from privado.colmeia_pagina_vendas where id;
$$;
create function public.colmeia_pagina_editar()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.eh_admin() then raise insufficient_privilege; end if;
  return (select jsonb_build_object('conteudo', rascunho, 'revisao', revisao) from privado.colmeia_pagina_vendas where id);
end;
$$;
create function public.colmeia_pagina_salvar(conteudo jsonb, versao integer, publicar boolean)
returns integer language plpgsql security definer set search_path = '' as $$
declare nova_revisao integer;
begin
  if not privado.eh_admin() then raise insufficient_privilege; end if;
  if jsonb_typeof(conteudo) is distinct from 'object' or pg_column_size(conteudo) > 16000
    or exists (select 1 from jsonb_each(conteudo) e where e.key not in ('apresentacao','sobre','rodas','polen','comunidade','formato') or jsonb_typeof(e.value) <> 'string' or length(e.value #>> '{}') not between 1 and 1500)
  then raise exception 'Conteúdo inválido' using errcode = '22023'; end if;
  update privado.colmeia_pagina_vendas p
    set rascunho = conteudo, publicado = case when publicar then conteudo else p.publicado end, revisao = p.revisao + 1
    where p.id and p.revisao = versao and (not publicar or p.rascunho = conteudo)
    returning p.revisao into nova_revisao;
  return nova_revisao;
end;
$$;
revoke all on function public.colmeia_pagina_publicada(), public.colmeia_pagina_editar(), public.colmeia_pagina_salvar(jsonb,integer,boolean) from public, anon, authenticated;
grant execute on function public.colmeia_pagina_publicada() to anon, authenticated;
grant execute on function public.colmeia_pagina_editar(), public.colmeia_pagina_salvar(jsonb,integer,boolean) to authenticated;
