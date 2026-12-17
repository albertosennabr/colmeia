import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useColmeia } from '../../lib/contexto'
import { VisaoGeral } from './VisaoGeral'
import { AdminCiclos } from './AdminCiclos'
import { AdminBiblioteca } from './AdminBiblioteca'
import { AdminPilares } from './AdminPilares'
import { AdminMembras } from './AdminMembras'
import { AdminComunidade } from './AdminComunidade'
import { AdminInscricoes } from './AdminInscricoes'
import { AdminOferta } from './AdminOferta'
import { AdminPaginaVendas } from './AdminPaginaVendas'
import { AdminConvites } from './AdminConvites'
import { AdminPortugal } from './AdminPortugal'
import { PrimeiroAcesso } from '../../components/PrimeiroAcesso'

const ABAS = [
  ['geral', 'Visão geral'],
  ['inscricoes', 'Inscrições'],
  ['pagina', 'Página de vendas'],
  ['biblioteca', 'Biblioteca'],
  ['ciclos', 'Ciclos e rodas'],
  ['pilares', 'Pilares'],
  ['membras', 'Membras'],
  ['comunidade', 'Comunidade'],
] as const

export function Painel() {
  const { perfil } = useColmeia()
  const [params, setParams] = useSearchParams()
  const aba = ABAS.find(([id]) => id === params.get('aba'))?.[0] ?? 'geral'

  if (perfil && !perfil.admin) return <Navigate to="/" replace />
  if (!perfil) return null

  return (
    <>
      <header className="painel-colmeia-capa">
        <h1>Painel da Colmeia</h1>
        <p>Gerencie as inscrições, os encontros e os materiais do ciclo.</p>
      </header>

      <PrimeiroAcesso key={perfil.id} conta={perfil.id} painel />

      <div className="abas" role="tablist" aria-label="Seções do painel">
        {ABAS.map(([id, nome]) => (
          <button key={id} role="tab" aria-selected={aba === id} onClick={() => setParams({ aba: id })}>{nome}</button>
        ))}
      </div>

      <div role="tabpanel">
        {aba === 'geral' && <VisaoGeral irPara={(a) => setParams({ aba: a })} />}
        {aba === 'inscricoes' && (
          <div className="secao">
            <AdminInscricoes />
            <AdminPortugal />
            <AdminConvites />
            <AdminOferta />
            <details className="cartao">
              <summary>Simulação para a equipe</summary>
              <p>Veja como a inscrição aparece para uma aluna. Os dados da simulação ficam nesta sessão e nenhum pagamento é criado.</p>
              <Link to="/painel/revisao" className="botao botao-claro">Abrir simulação de inscrição</Link>
            </details>
          </div>
        )}
        {aba === 'biblioteca' && <AdminBiblioteca />}
        {aba === 'pagina' && <AdminPaginaVendas />}
        {aba === 'ciclos' && <AdminCiclos />}
        {aba === 'pilares' && <AdminPilares />}
        {aba === 'membras' && <AdminMembras />}
        {aba === 'comunidade' && <AdminComunidade />}
      </div>
    </>
  )
}
