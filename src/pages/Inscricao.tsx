import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Marca } from '../components/Layout'
import { carregarOferta, inscrever, ofertaTeste as rascunhoDoCiclo, valorEmReais, type Oferta } from '../lib/inscricoes'

const dataDoCiclo = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' })
const pilares = ['Geleia Real', 'Voo da Autonomia', 'Colmeia Viva', 'Voo da Independência', 'Favo de Mel', 'Voo Nupcial']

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
      {!ofertaTeste && (
        <>
          <section className="oferta-colmeia-capa colmeia-hero">
            <img src={import.meta.env.BASE_URL + 'ciclo/favos.png'} alt="" fetchPriority="high" />
            <div>
              <p>Primeiro ciclo da Colmeia</p>
              <h1>{oferta?.titulo ?? rascunhoDoCiclo.titulo}</h1>
              <p>Quatro meses em comunidade para conversar sobre afetos, escolhas e dinheiro e experimentar maneiras de viver com mais autonomia.</p>
              <Link to="/cadastro" className="botao botao-claro">Criar minha conta na Colmeia</Link>
              {!carregando && !oferta && <p>Inscrições em breve</p>}
            </div>
          </section>
          <section className="colmeia-acompanhamento" aria-labelledby="o-que-e-colmeia">
            <img src={import.meta.env.BASE_URL + 'ciclo/mel-e-polen.png'} alt="Mel, pólen e favos" loading="lazy" />
            <div>
              <h2 id="o-que-e-colmeia">O que é a Colmeia?</h2>
              <p>É uma comunidade de mulheres inspirada na sabedoria das abelhas. Em grupos que começam e terminam juntos, cada ciclo aprofunda um tema e propõe exercícios para levar as conversas para a vida cotidiana.</p>
              <p>Como os lados de um favo, seis pilares sustentam o projeto.</p>
              <ul className="colmeia-pilares">{pilares.map((pilar) => <li key={pilar}>{pilar}</li>)}</ul>
            </div>
          </section>
          <section className="colmeia-vivencia" aria-labelledby="vivencia-colmeia">
            <h2 id="vivencia-colmeia">O que você encontra no ciclo</h2>
            <div className="grade-3">
              <article className="cartao"><h3>Oito rodas ao vivo</h3><p>Encontros on-line a cada quinze dias, com 80 minutos de acolhida, conversa e prática.</p></article>
              <article className="cartao"><h3>Grãos de Pólen</h3><p>Áudios curtos da Paula, de 5 a 10 minutos, com propostas para experimentar entre as rodas.</p></article>
              <article className="cartao"><h3>Comunidade e biblioteca</h3><p>Converse com o grupo, encontre o próximo encontro e revisite os materiais em um espaço próprio, fora das redes sociais.</p></article>
            </div>
          </section>
          <section className="colmeia-acompanhamento" aria-labelledby="acompanhamento-colmeia">
            <img src={import.meta.env.BASE_URL + 'ciclo/paula.png'} alt="Paula" loading="lazy" />
            <div>
              <h2 id="acompanhamento-colmeia">Como acontece uma roda com a Paula?</h2>
              <ol className="colmeia-roteiro">
                <li><strong>Abertura Bem me quero.</strong> Cada mulher tem um momento de chegada.</li>
                <li><strong>Reflexão e prática.</strong> Paula apresenta uma ideia e conduz um exercício.</li>
                <li><strong>Roda de voz.</strong> Cada uma pode compartilhar no seu tempo. Essa parte não é gravada.</li>
                <li><strong>Fechamento.</strong> Você leva uma pequena proposta para experimentar até o próximo encontro.</li>
              </ol>
            </div>
          </section>
          {!carregando && !oferta && <section className="cartao" aria-labelledby="matricula-colmeia">
            <h2 id="matricula-colmeia">Matrícula no ciclo</h2>
            <p>O ciclo custa R$ 548 à vista ou em até 12x no cartão, com juros. O Mercado Pago informa as parcelas e o total antes da confirmação.</p>
            <button className="botao" disabled>Comprar acesso ao ciclo</button>
            <p className="suave">Você já pode criar uma conta para acessar a Colmeia quando a matrícula estiver disponível.</p>
          </section>}
        </>
      )}
      {oferta && (
        <div className="grade-2">
          <section className="oferta-colmeia-capa">
            {ofertaTeste && <p>Prévia para revisão · use dados fictícios</p>}
            {ofertaTeste ? <h1>{oferta.titulo}</h1> : <h2>Inscrição no ciclo {oferta.titulo}</h2>}
            <p>{oferta.tema}</p>
            <p>Quatro meses de comunidade, oito rodas quinzenais e Grãos de Pólen entre os encontros.</p>
            <p>{dataDoCiclo.format(new Date(oferta.inicio))} a {dataDoCiclo.format(new Date(oferta.fim))}
              {oferta.vagas !== null && ` · ${oferta.vagas} vagas`}
            </p>
            <strong>{valorEmReais(oferta.valor_centavos)} {ofertaTeste ? '· valor em revisão' : 'pelo ciclo'}</strong>
          </section>
          {!ofertaTeste ? (
            <section className="cartao">
              <h2>Garanta sua vaga na Colmeia</h2>
              <p><strong>{valorEmReais(oferta.valor_centavos)} à vista</strong> ou em até 12x no cartão, com juros pagos pela aluna.</p>
              <p>Você escolhe o número de parcelas no Mercado Pago e confere o valor de cada parcela e o total antes de confirmar.</p>
              <Link to="/cadastro" className="botao">Criar conta e comprar</Link>
              <p><Link to="/entrar">Já tenho conta e quero me matricular</Link></p>
              <p className="suave">Acesso liberado após a confirmação do pagamento.</p>
            </section>
          ) : concluida ? (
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
