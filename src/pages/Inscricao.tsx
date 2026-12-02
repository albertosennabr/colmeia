import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Marca } from '../components/Layout'
import { carregarOferta, inscrever, ofertaTeste as rascunhoDoCiclo, valorEmReais, type Oferta } from '../lib/inscricoes'

const dataDoCiclo = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' })

export function Inscricao({ ofertaTeste, registrarTeste }: {
  ofertaTeste?: Oferta
  registrarTeste?: (nome: string, email: string) => void
}) {
  const [oferta, setOferta] = useState<Oferta | null>(ofertaTeste ?? null)
  const [enviando, setEnviando] = useState(false)
  const [concluida, setConcluida] = useState(false)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(!ofertaTeste)

  useEffect(() => {
    if (ofertaTeste) return
    let ativa = true
    carregarOferta().then((dados) => {
      if (ativa) setOferta(dados)
    }).catch(() => {
      if (ativa) setErro('A oferta não carregou. Atualize a página para tentar novamente.')
    }).finally(() => {
      if (ativa) setCarregando(false)
    })
    return () => { ativa = false }
  }, [ofertaTeste])

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!oferta || enviando) return
    const dados = new FormData(evento.currentTarget)
    const nome = String(dados.get('nome')).trim()
    const email = String(dados.get('email')).trim().toLowerCase()
    if (nome.length < 2) {
      setErro('Informe o nome que você prefere usar.')
      return
    }
    setEnviando(true)
    setErro('')
    try {
      if (registrarTeste) registrarTeste(nome, email)
      else await inscrever(oferta.ciclo_id, nome, email)
      setConcluida(true)
    } catch {
      setErro('Não foi possível registrar sua inscrição. Confira os dados e tente novamente.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="oferta-colmeia">
      <header className="oferta-colmeia-topo">
        <Marca claro={false} link={false} />
        <nav aria-label="Sua conta" style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          <Link to="/entrar" className="botao botao-claro">Acessar minha conta</Link>
          <Link to="/cadastro" className="botao">Criar conta</Link>
        </nav>
      </header>
      {carregando && <p role="status">Carregando inscrições…</p>}
      {erro && <p role="alert">{erro}</p>}
      {!carregando && !oferta && (
        <>
          <section className="oferta-colmeia-capa">
            <p>Colmeia · Autonomia feminina</p>
            <h1>{rascunhoDoCiclo.titulo}</h1>
            <p>Um ciclo para cultivar autonomia afetiva e financeira em comunidade, com rodas de conversa, práticas e materiais para explorar entre os encontros.</p>
            <strong>Inscrições em breve</strong>
          </section>
          <section className="grade-3" aria-label="Como funciona o ciclo">
            <article className="cartao"><h2>Oito rodas quinzenais</h2><p>Encontros em grupo para conversar e experimentar práticas ligadas aos pilares da Colmeia.</p></article>
            <article className="cartao"><h2>Grãos de Pólen</h2><p>Propostas para levar as reflexões das rodas para o dia a dia.</p></article>
            <article className="cartao"><h2>Área da membra</h2><p>Um espaço para acompanhar os encontros, acessar a biblioteca e conversar com a comunidade.</p></article>
          </section>
          <section className="cartao" aria-labelledby="matricula-colmeia">
            <h2 id="matricula-colmeia">Matrícula no ciclo</h2>
            <p>Datas, vagas e investimento serão divulgados na abertura das inscrições.</p>
            <button className="botao" disabled>Comprar acesso ao ciclo</button>
            <p className="suave">Você já pode criar uma conta para acessar a Colmeia quando a matrícula estiver disponível.</p>
          </section>
        </>
      )}
      {oferta && (
        <div className="grade-2">
          <section className="oferta-colmeia-capa">
            {ofertaTeste && <p>Prévia para revisão · use dados fictícios</p>}
            <h1>{oferta.titulo}</h1>
            <p>{oferta.tema}</p>
            <p>Quatro meses de comunidade, oito rodas quinzenais e Grãos de Pólen entre os encontros.</p>
            <p>{dataDoCiclo.format(new Date(oferta.inicio))} a {dataDoCiclo.format(new Date(oferta.fim))}
              {oferta.vagas !== null && ` · ${oferta.vagas} vagas`}
            </p>
            <strong>{valorEmReais(oferta.valor_centavos)} {ofertaTeste ? '· valor em revisão' : 'pelo ciclo'}</strong>
          </section>
          {concluida ? (
            <section className="cartao" role="status">
              <h2>{ofertaTeste ? 'Inscrição de teste registrada' : 'Inscrição recebida'}</h2>
              <p>{ofertaTeste ? 'Abra o painel de teste para conferir e confirmar a inscrição.' : 'Sua inscrição está pendente. Aguarde as orientações da equipe para concluir a matrícula.'}</p>
            </section>
          ) : (
            <form className="cartao" onSubmit={enviar}>
              <h2>Inscrição no ciclo</h2>
              <label htmlFor="inscricao-nome">Nome</label>
              <input id="inscricao-nome" className="entrada" name="nome" autoComplete="name" required maxLength={100} />
              <label htmlFor="inscricao-email">E-mail</label>
              <input id="inscricao-email" className="entrada" name="email" type="email" autoComplete="email" required maxLength={254} />
              <p className="suave">A equipe usa seu nome e e-mail para acompanhar a inscrição e orientar a matrícula.</p>
              <button className="botao" type="submit" disabled={enviando}>{enviando ? 'Registrando…' : 'Registrar inscrição'}</button>
            </form>
          )}
        </div>
      )}
    </main>
  )
}
