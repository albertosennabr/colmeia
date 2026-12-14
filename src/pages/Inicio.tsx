import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, SELECT_POST, type Conteudo, type Post, type Roda } from '../lib/supabase'
import { cicloAtual, pilarPorSlug, useColmeia } from '../lib/contexto'
import { duracaoRodaMs, haQuanto } from '../lib/formato'
import { Hexagono } from '../components/Hexagono'
import { PrimeiroAcesso } from '../components/PrimeiroAcesso'
import { CartaoCiclo, CartaoProximaRoda, Esqueleto } from '../components/Partes'
import { IconePerfil, IconePlay } from '../components/Icones'

function saudacao() {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

export function Inicio() {
  const { perfil, pilares, ciclos } = useColmeia()
  const ciclo = cicloAtual(ciclos)
  const [agenda, setAgenda] = useState<Roda[]>([])
  const [agora, setAgora] = useState(Date.now)
  const [destaque, setDestaque] = useState<Conteudo | null>(null)
  const [posts, setPosts] = useState<Post[] | null>(null)

  useEffect(() => {
    supabase.from('rodas').select('*').gt('data', new Date(Date.now() - duracaoRodaMs).toISOString()).order('data').then(({ data }) => setAgenda(data ?? []))
    supabase.from('conteudos').select('*').eq('destaque', true).or('arquivo.not.is.null,url.not.is.null').limit(1).then(({ data }) => setDestaque(data?.[0] ?? null))
    supabase.from('posts').select(SELECT_POST).order('criado_em', { ascending: false }).limit(3).then(({ data }) => setPosts((data as unknown as Post[]) ?? []))
    const intervalo = window.setInterval(() => setAgora(Date.now()), 30000)
    return () => window.clearInterval(intervalo)
  }, [])

  const proxima = agenda.find(r => Date.parse(r.data) + duracaoRodaMs > agora)
  const cicloDaRoda = proxima ? ciclos.find((c) => c.id === proxima.ciclo_id) : undefined

  return (
    <>
      <div className="oferta-colmeia-capa colmeia-boas-vindas" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: 16 }}>{saudacao()}, {perfil?.nome || 'rainha'}</span>
          <h1>{ciclo?.titulo ?? 'Minha Colmeia'}</h1>
          <Link className="botao botao-claro" to="/ciclo">Ver aulas do ciclo</Link>
          {ciclos.length > 1 && <Link className="botao botao-claro" to="/ciclos">Meus ciclos</Link>}
        </div>
        <Link to="/perfil" aria-label="O meu perfil" className="voltar so-celular" style={{ justifyContent: 'center', color: 'var(--creme)' }}><IconePerfil /></Link>
      </div>

      {proxima && <CartaoProximaRoda roda={proxima} ciclo={cicloDaRoda} agora={agora} />}

      {perfil && <PrimeiroAcesso key={perfil.id} conta={perfil.id} />}

      <nav className="grade-3" aria-label="Atalhos da área da membra">
        <Link to="/ciclo" className="cartao"><h2>Meu ciclo</h2><p>Consulte os encontros e o calendário.</p></Link>
        <Link to="/biblioteca" className="cartao"><h2>Biblioteca</h2><p>Ouça os Grãos de Pólen e reveja os materiais.</p></Link>
        <Link to="/comunidade" className="cartao"><h2>Comunidade</h2><p>Converse com o grupo entre as rodas.</p></Link>
      </nav>

      {perfil?.admin && (
        <div className="so-celular">
          <Link className="botao botao-claro" to="/painel">Abrir painel da Colmeia</Link>
        </div>
      )}

      <div className="grade-2">
        <div className="secao" style={{ gap: 16 }}>
          {ciclo && <CartaoCiclo ciclo={ciclo} pilares={pilares} />}

          {destaque && (
            <Link to="/biblioteca" className="cartao" style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <span style={{ flex: 'none', width: 46, height: 46, borderRadius: 23, background: 'var(--terracota)', color: 'var(--branco)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><IconePlay /></span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span className="rotulo">Para ouvir esta semana</span>
                <span style={{ fontSize: 16, fontWeight: 700 }}>{destaque.titulo}{destaque.duracao_min ? ` · ${destaque.duracao_min} min` : ''}</span>
              </span>
            </Link>
          )}

          <section className="secao" aria-labelledby="t-conversas">
            <div className="linha-titulo">
              <h2 id="t-conversas">Na Colmeia agora</h2>
              <Link to="/comunidade" style={{ fontWeight: 700, fontSize: 15 }}>Ver tudo</Link>
            </div>
            {posts === null && <Esqueleto altura={90} />}
            {posts?.length === 0 && <p className="vazio">Ainda ninguém escreveu. Que tal ser a primeira?</p>}
            {posts?.map((p) => (
              <Link key={p.id} to={`/post/${p.id}`} className="cartao" style={{ gap: 4 }}>
                <span className="suave" style={{ fontSize: 13 }}><b style={{ color: 'var(--espresso)' }}>{p.perfis?.nome}</b> · {pilarPorSlug(pilares, p.pilar_slug)?.nome ?? 'Conversa geral'} · {haQuanto(p.criado_em)}</span>
                <span style={{ fontSize: 15, lineHeight: 1.45 }}>{p.texto.length > 120 ? p.texto.slice(0, 120) + '…' : p.texto}</span>
              </Link>
            ))}
          </section>
        </div>
        <section className="secao" aria-labelledby="t-pilares" style={{ gap: 16 }}>
          <h2 id="t-pilares">Os seis pilares da Colmeia</h2>
          <p className="texto">
            São a base de tudo o que vivemos aqui, inspirados na colmeia. Cada ciclo escolhe um tema e aprofunda um ou mais pilares.
          </p>
          <div className="so-celular" style={{ justifyContent: 'center' }}><Hexagono pilares={pilares} largura={96} /></div>
          <div className="so-desktop" style={{ justifyContent: 'center', paddingTop: 8 }}><Hexagono pilares={pilares} largura={128} /></div>
          <Link to="/proposta" style={{ fontWeight: 700, alignSelf: 'center' }}>Entender como a Colmeia funciona</Link>
        </section>
      </div>
    </>
  )
}
