import { useEffect, useState } from 'react'
import { listarInscricoes, valorEmReais, type Inscricao } from '../../lib/inscricoes'

export function AdminInscricoes({ teste, confirmarTeste }: {
  teste?: Inscricao[]
  confirmarTeste?: (id: number) => void
}) {
  const [lista, setLista] = useState<Inscricao[] | null>(null)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const inscricoes = teste ?? lista
  const termo = busca.trim().toLowerCase()
  const resultados = inscricoes?.filter((item) => item.nome.toLowerCase().includes(termo) || item.email.includes(termo))

  useEffect(() => {
    if (teste) return
    let ativa = true
    listarInscricoes().then((dados) => {
      if (ativa) setLista(dados)
    }).catch(() => {
      if (ativa) setErro('Não foi possível carregar as inscrições.')
    })
    return () => { ativa = false }
  }, [teste])

  return (
    <section className="secao">
      <h2>Inscrições no ciclo</h2>
      {!!inscricoes?.length && <input className="entrada" type="search" aria-label="Buscar por nome ou e-mail" placeholder="Buscar por nome ou e-mail" value={busca} onChange={(evento) => setBusca(evento.target.value)} />}
      {erro && <p role="alert">{erro}</p>}
      {!inscricoes && !erro && <p role="status">Carregando inscrições…</p>}
      {inscricoes?.length === 0 && <p className="vazio">As novas inscrições aparecerão aqui.</p>}
      {!!inscricoes?.length && resultados?.length === 0 && <p className="vazio">Nenhuma inscrição encontrada.</p>}
      {resultados?.map((item) => (
        <article className="cartao" key={item.id}>
          <span className="rotulo">{item.estado === 'pendente' ? 'Aguardando pagamento' : 'Pagamento confirmado'}</span>
          <h3>{item.nome}</h3>
          <p>{item.email}</p>
          <p className="suave">{item.ciclo} · {valorEmReais(item.valor_centavos)}</p>
          {item.estado === 'pendente' && confirmarTeste && <button className="botao botao-claro" onClick={() => confirmarTeste(item.id)}>Simular retorno aprovado</button>}
        </article>
      ))}
    </section>
  )
}
