import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Marca } from '../components/Layout'
import { supabase } from '../lib/supabase'
import type { ConteudoPagina } from '../lib/paginaVendas'
import { carregarOferta, inscrever, ofertaTeste as rascunhoDoCiclo, valorEmReais, type Oferta } from '../lib/inscricoes'

const dataDoCiclo = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' })
const pilares = ['Geleia Real', 'Voo da Autonomia', 'Colmeia Viva', 'Voo da Independência', 'Favo de Mel', 'Voo Nupcial']

export function Inscricao({ ofertaTeste, registrarTeste }: {
  ofertaTeste?: Oferta
  registrarTeste?: (nome: string, email: string) => void
}) {
  const [pagina, setPagina] = useState<ConteudoPagina>({})
  const [oferta, setOferta] = useState<Oferta | null>(ofertaTeste ?? null)
  const [enviando, setEnviando] = useState(false)
  const [concluida, setConcluida] = useState(false)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(!ofertaTeste)
  const portugal = oferta?.ciclo_id === 1 && !ofertaTeste
  const [abrir, setAbrir] = useState(false)
  const opcoes = useRef<HTMLElement>(null)
  const ficha = useRef<HTMLElement>(null)
  const [falha, setFalha] = useState('')

  useEffect(() => {
    if (abrir) ficha.current?.focus()
  }, [abrir])

  useEffect(() => {
    if (ofertaTeste) return
    let ativa = true
    void supabase.rpc('colmeia_pagina_publicada').then(({ data, error }) => {
      if (ativa && !error && data) setPagina(data)
    })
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
      if (portugal) setFalha('Indique o seu nome completo.')
      else setErro('Informe o nome que você prefere usar.')
      return
    }
    setEnviando(true)
    setFalha('')
    setErro('')
    try {
      if (portugal) {
        const { error } = await supabase.rpc('colmeia_solicitar_portugal', { ciclo: oferta.ciclo_id, nome, email })
        if (error) throw error
      } else if (registrarTeste) registrarTeste(nome, email)
      else await inscrever(oferta.ciclo_id, nome, email)
      setConcluida(true)
    } catch {
      if (portugal) setFalha('Não foi possível enviar o pedido. Verifique os dados e tente novamente.')
      else setErro('Não foi possível registrar sua inscrição. Confira os dados e tente novamente.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="oferta-colmeia">
      <header className="oferta-colmeia-topo">
        <Marca claro={false} link={false} />
        <nav aria-label="Sua conta" style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          <Link to="/entrar" className="botao botao-claro">Área da aluna</Link>
        </nav>
      </header>
      {carregando && <p role="status">Carregando inscrições…</p>}
      {erro && <p role="alert">{erro}</p>}
      {!ofertaTeste && (
        <>
          <section className="oferta-colmeia-capa colmeia-hero">
            <img src={import.meta.env.BASE_URL + 'ciclo/favos.png'} alt="" fetchPriority="high" />
            <div>
              <p>Primeiro ciclo da Colmeia</p>
              <h1>{oferta?.titulo ?? rascunhoDoCiclo.titulo}</h1>
              <p>{pagina.apresentacao ?? 'Quatro meses em comunidade para conversar sobre afetos, escolhas e dinheiro e experimentar maneiras de viver com mais autonomia.'}</p>
              {oferta && <>
                <p className="venda-resumo">8 rodas on-line · {dataDoCiclo.format(new Date(oferta.inicio))} a {dataDoCiclo.format(new Date(oferta.fim))}</p>
                <div className="venda-acao">
                  <button className="botao botao-claro" onClick={() => { opcoes.current?.focus(); opcoes.current?.scrollIntoView({ block: 'center' }) }}>Quero me inscrever</button>
                  <span>Brasil · {valorEmReais(oferta.valor_centavos)}{portugal && <><br />Portugal · € 98</>}</span>
                </div>
              </>}
              {!carregando && !erro && !oferta && <p>Inscrições em breve</p>}
            </div>
          </section>
          <section className="colmeia-acompanhamento" aria-labelledby="o-que-e-colmeia">
            <img src={import.meta.env.BASE_URL + 'ciclo/mel-e-polen.png'} alt="Mel, pólen e favos" loading="lazy" />
            <div>
              <h2 id="o-que-e-colmeia">O que é a Colmeia?</h2>
              <p>{pagina.sobre ?? 'É uma comunidade de mulheres inspirada na sabedoria das abelhas. Em grupos que começam e terminam juntos, cada ciclo aprofunda um tema e propõe exercícios para levar as conversas para a vida cotidiana.'}</p>
              <p>Como os lados de um favo, seis pilares sustentam o projeto.</p>
              <ul className="colmeia-pilares">{pilares.map((pilar) => <li key={pilar}>{pilar}</li>)}</ul>
            </div>
          </section>
          <section className="colmeia-vivencia" aria-labelledby="vivencia-colmeia">
            <h2 id="vivencia-colmeia">O que você encontra no ciclo</h2>
            <div className="grade-3">
              <article className="cartao"><h3>Oito rodas ao vivo</h3><p>{pagina.rodas ?? 'Encontros on-line a cada quinze dias, com 80 minutos de acolhida, conversa e prática.'}</p></article>
              <article className="cartao"><h3>Grãos de Pólen</h3><p>{pagina.polen ?? 'Áudios curtos da Paula, de 5 a 10 minutos, com propostas para experimentar entre as rodas.'}</p></article>
              <article className="cartao"><h3>Comunidade e biblioteca</h3><p>{pagina.comunidade ?? 'Converse com o grupo, encontre o próximo encontro e revisite os materiais em um espaço próprio, fora das redes sociais.'}</p></article>
            </div>
          </section>
          <section className="colmeia-acompanhamento" aria-labelledby="acompanhamento-colmeia">
            <img src={import.meta.env.BASE_URL + 'ciclo/paula.png'} alt="Paula" loading="lazy" />
            <div>
              <h2 id="acompanhamento-colmeia">Como acontece uma roda com a Paula?</h2>
              <ol className="colmeia-roteiro">
                <li><strong>Abertura Bem me quero.</strong> Cada mulher tem um momento de chegada.</li>
                <li><strong>Reflexão e prática.</strong> {pagina.formato ?? 'Paula apresenta uma ideia e conduz um exercício.'}</li>
                <li><strong>Roda de voz.</strong> Cada uma pode compartilhar no seu tempo. Essa parte não é gravada.</li>
                <li><strong>Fechamento.</strong> Você leva uma pequena proposta para experimentar até o próximo encontro.</li>
              </ol>
            </div>
          </section>
        </>
      )}
      {oferta && !ofertaTeste && (
        <section ref={opcoes} tabIndex={-1} className="venda-oferta" aria-labelledby="titulo-inscricao">
          <div>
            <p className="rotulo">Inscrição no ciclo</p>
            <h2 id="titulo-inscricao">{oferta.titulo}</h2>
            <p>{dataDoCiclo.format(new Date(oferta.inicio))} a {dataDoCiclo.format(new Date(oferta.fim))}
              {oferta.vagas !== null && ` · Turma de ${oferta.vagas} mulheres`}</p>
            <p>Inclui as oito rodas, os materiais do ciclo e a comunidade.</p>
          </div>
          <div>
            <article className="regiao">
              <h3>Brasil</h3><strong>{valorEmReais(oferta.valor_centavos)}</strong>
              <p>À vista ou em até 12x com juros no cartão pelo Mercado Pago.</p>
              <Link to="/cadastro" className="botao">Inscrição no Brasil</Link>
              <Link to="/entrar">Já tenho conta</Link>
            </article>
            {portugal && <article className="regiao">
              <h3>Portugal</h3><strong>€ 98</strong>
              <p>Transferência bancária em euros. Receba as instruções por e-mail.</p>
              <button className="botao" aria-expanded={abrir} onClick={() => abrir ? ficha.current?.focus() : setAbrir(true)}>Inscrição em Portugal</button>
            </article>}
          </div>
          {portugal && abrir && <section className="pedido-pt" ref={ficha} tabIndex={-1} aria-label="Pedido de inscrição em Portugal">
            <h3>Portugal · € 98 pelo ciclo completo</h3>
            {concluida ? <p role="status">Pedido recebido. A equipa enviará os dados bancários por e-mail. Após a confirmação da transferência, receberá o convite para concluir a matrícula.</p> :
              <form onSubmit={enviar}>
                <p>Indique os seus dados para receber as instruções de transferência. A inscrição fica confirmada após a verificação do pagamento pela equipa.</p>
                <label>Nome completo<input className="entrada" name="nome" autoComplete="name" minLength={2} maxLength={100} required /></label>
                <label>E-mail<input className="entrada" name="email" type="email" autoComplete="email" maxLength={254} required /></label>
                {falha && <p role="alert">{falha}</p>}
                <button className="botao" disabled={enviando}>{enviando ? 'A enviar…' : 'Pedir instruções de pagamento'}</button>
              </form>}
          </section>}
        </section>
      )}
      {oferta && ofertaTeste && (
        <div className="grade-2">
          <section className="oferta-colmeia-capa">
            <p>Prévia para revisão · use dados fictícios</p>
            <h1>{oferta.titulo}</h1>
            <p>{oferta.tema}</p>
            <p>{dataDoCiclo.format(new Date(oferta.inicio))} a {dataDoCiclo.format(new Date(oferta.fim))}</p>
            <strong>{valorEmReais(oferta.valor_centavos)} · valor em revisão</strong>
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
