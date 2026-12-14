import { useState } from 'react'
import { Link } from 'react-router-dom'

const etapasAluna = [
  { titulo: 'Meu ciclo', texto: 'Veja o calendário e abra o próximo encontro quando o link estiver disponível.', rota: '/ciclo' },
  { titulo: 'Biblioteca', texto: 'Encontre os Grãos de Pólen e os materiais para revisitar entre os encontros.', rota: '/biblioteca' },
  { titulo: 'Comunidade', texto: 'Apresente-se, compartilhe suas experiências e acompanhe as conversas do grupo.', rota: '/comunidade' },
]

const etapasPainel = [
  { titulo: 'Inscrições', texto: 'Acompanhe as matrículas e consulte o preço da oferta do ciclo.', rota: '/painel?aba=inscricoes' },
  { titulo: 'Ciclos e rodas', texto: 'Revise o calendário e adicione os links dos encontros.', rota: '/painel?aba=ciclos' },
  { titulo: 'Biblioteca', texto: 'Envie os áudios e materiais do ciclo.', rota: '/painel?aba=biblioteca' },
  { titulo: 'Comunidade', texto: 'Abra o formulário para escrever uma publicação para o grupo.', rota: '/painel?aba=comunidade' },
]

export function PrimeiroAcesso({ conta, painel = false }: { conta: string; painel?: boolean }) {
  const chave = (painel ? 'colmeia:primeiro-painel:' : 'colmeia:primeiro-acesso:') + conta
  const etapas = painel ? etapasPainel : etapasAluna
  const [aberto, setAberto] = useState(() => {
    try { return localStorage.getItem(chave) !== 'concluido' } catch { return true }
  })
  const [passo, setPasso] = useState(0)
  const etapa = etapas[passo]

  function concluir() {
    try { localStorage.setItem(chave, 'concluido') } catch { /* A navegação segue disponível sem armazenamento. */ }
    setAberto(false)
  }

  if (!aberto) {
    return <button type="button" className="botao-texto" onClick={() => {
      setPasso(0)
      setAberto(true)
    }}>{painel ? 'Rever o guia do painel' : 'Rever o guia da Colmeia'}</button>
  }

  return (
    <section className="cartao" aria-labelledby="guia-colmeia">
      <h2 id="guia-colmeia">{painel ? 'Primeiro acesso ao painel' : 'Primeiro acesso à Colmeia'}</h2>
      <div aria-live="polite">
        <h3>{etapa.titulo}</h3>
        <p>{etapa.texto}</p>
      </div>
      <Link to={etapa.rota}>Abrir {etapa.titulo.toLocaleLowerCase('pt-BR')}</Link>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        {passo > 0 && <button className="botao botao-claro" onClick={() => setPasso(passo - 1)}>Voltar</button>}
        {passo < etapas.length - 1
          ? <button className="botao" onClick={() => setPasso(passo + 1)}>Próximo</button>
          : <button className="botao" onClick={concluir}>Concluir guia</button>}
        <button className="botao-texto" onClick={concluir}>Agora não</button>
      </div>
    </section>
  )
}
