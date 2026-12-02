import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ofertaTeste, type Inscricao as Registro } from '../lib/inscricoes'
import { Inscricao } from './Inscricao'
import { AdminInscricoes } from './painel/AdminInscricoes'

export function Revisao() {
  const [inscricoes, setInscricoes] = useState<Registro[]>([])
  const [painel, setPainel] = useState(false)

  function registrar(nome: string, email: string) {
    setInscricoes((atuais) => {
      if (atuais.some((item) => item.email === email)) return atuais
      return [...atuais, {
        id: atuais.length + 1, ciclo_id: ofertaTeste.ciclo_id, ciclo: ofertaTeste.titulo,
        nome, email, estado: 'pendente', valor_centavos: ofertaTeste.valor_centavos, criado_em: new Date().toISOString(),
      }]
    })
  }

  return (
    <>
      <nav className="oferta-colmeia-topo oferta-colmeia-revisao" aria-label="Prévia de revisão">
        <Link to="/painel?aba=inscricoes">Voltar ao painel</Link>
        <button className="botao botao-claro" onClick={() => setPainel(!painel)}>{painel ? 'Abrir inscrição de teste' : 'Abrir painel de teste'}</button>
      </nav>
      {painel ? (
        <main className="oferta-colmeia">
          <h1>Painel da Colmeia</h1>
          <p>Dados fictícios desta sessão. Nenhuma cobrança é gerada.</p>
          <AdminInscricoes teste={inscricoes} confirmarTeste={(id) => setInscricoes((atuais) => atuais.map((item) => item.id === id ? { ...item, estado: 'confirmada' } : item))} />
        </main>
      ) : <Inscricao ofertaTeste={ofertaTeste} registrarTeste={registrar} />}
    </>
  )
}
