import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

type Pedido = { id: number; nome: string; email: string; criado_em: string; confirmado_em: string | null }

export function AdminPortugal() {
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [aviso, setAviso] = useState('Carregando pedidos…')
  const [versao, atualizar] = useState(0)
  useEffect(() => {
    let ativo = true
    void supabase.rpc('colmeia_listar_portugal').then(({ data, error }) => {
      if (!ativo) return
      setPedidos(data ?? [])
      setAviso(error ? 'Não foi possível consultar os pedidos.' : data.length ? '' : 'Nenhum pedido recebido.')
    })
    return () => { ativo = false }
  }, [versao])

  async function confirmar(p: Pedido) {
    if (!window.confirm('Conferiu o crédito de € 98 na conta para ' + p.email + '? Esta ação registra o pagamento. O convite deve ser enviado em seguida.')) return
    setAviso('Registrando…')
    const { error } = await supabase.rpc('colmeia_confirmar_portugal', { pedido: p.id })
    if (error) setAviso('Não foi possível confirmar. Atualize os pedidos.')
    else atualizar(v => v + 1)
  }

  return <section className="cartao">
    <h2>Portugal · € 98</h2>
    <p>Da sombra à luz · Envie por e-mail o titular e o IBAN autorizado para receber euros. O envio é manual.</p>
    <button className="botao botao-claro" onClick={() => atualizar(v => v + 1)}>Atualizar pedidos</button>
    <p role="status">{aviso}</p>
    {pedidos.map(p => <article className="cartao" key={p.id}>
      <span className="rotulo">{p.confirmado_em ? 'Transferência confirmada' : 'Aguardando transferência'}</span>
      <h3>{p.nome}</h3>
      <p>{p.email} · {new Date(p.criado_em).toLocaleDateString('pt-BR')}</p>
      {p.confirmado_em ? <p>Use “Gerar convite de cortesia” abaixo para este e-mail e ciclo. Envie o link à aluna para concluir a matrícula.</p> : <>
        <a href={'mailto:' + encodeURIComponent(p.email).replace('%40','@') + '?subject=' + encodeURIComponent('Colmeia · Da sombra à luz · Transferência de € 98')}>Escrever e-mail com instruções</a>
        <button className="botao" disabled={!!aviso} onClick={() => confirmar(p)}>Confirmar recebimento de € 98</button>
      </>}
    </article>)}
  </section>
}
