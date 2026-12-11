import { useState } from 'react'
import { Link } from 'react-router-dom'

const etapas = [
  { titulo: 'Meu ciclo', texto: 'Veja o calendário e abra o próximo encontro quando o link estiver disponível.', rota: '/ciclo' },
  { titulo: 'Biblioteca', texto: 'Encontre os Grãos de Pólen e os materiais para revisitar entre os encontros.', rota: '/biblioteca' },
  { titulo: 'Comunidade', texto: 'Apresente-se, compartilhe suas experiências e acompanhe as conversas do grupo.', rota: '/comunidade' },
]

export function PrimeiroAcesso({ conta }: { conta: string }) {
  const chave = 'colmeia:primeiro-acesso:' + conta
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
    }}>Rever o guia da Colmeia</button>
  }

  return (
    <section className="cartao" aria-labelledby="guia-colmeia">
      <h2 id="guia-colmeia">Primeiro acesso à Colmeia</h2>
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
