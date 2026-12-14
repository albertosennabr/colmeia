import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { carregarOferta, valorEmReais } from '../lib/inscricoes'

export function Matricula({ aoConfirmar }: { aoConfirmar: () => Promise<void> }) {
  const [oferta, setOferta] = useState<number | null>()
  const [erroOferta, setErroOferta] = useState(false)
  const [estado, setEstado] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const consultar = useCallback(async (acao: 'iniciar' | 'consultar') => {
    const { data, error } = await supabase.functions.invoke('colmeia-mercado-pago', { body: { acao } })
    if (error) {
      setEstado(anterior => anterior === 'pendente' && acao === 'consultar' ? anterior : 'erro')
      return
    }
    setEstado(data.estado)
    if (data.estado === 'confirmado') await aoConfirmar()
    if (acao === 'iniciar' && data.url) window.location.assign(data.url)
  }, [aoConfirmar])

  useEffect(() => {
    void carregarOferta().then((dados) => setOferta(dados?.valor_centavos ?? null)).catch(() => setErroOferta(true))
    void consultar('consultar')
  }, [consultar])

  useEffect(() => {
    if (estado !== 'pendente' || ocupado) return
    const intervalo = window.setInterval(() => void consultar('consultar'), 8000)
    return () => window.clearInterval(intervalo)
  }, [estado, ocupado, consultar])

  return (
    <section className="cartao">
      <h2>Matrícula no ciclo</h2>
      {!estado && <p role="status">Consultando sua matrícula…</p>}
      {estado === 'pendente' && <p role="status">Aguardando confirmação do Mercado Pago. Se já pagou, acompanhe por aqui. A página verifica o pagamento automaticamente.</p>}
      {estado === 'confirmado' && <p role="status">Pagamento confirmado. Abrindo o ciclo…</p>}
      {typeof oferta === 'number' && (estado === 'sem_checkout' || estado === 'pendente') && <>
        <p><strong>{valorEmReais(oferta)} à vista</strong> ou em até 12x no cartão, com juros.</p>
        <p>Consulte o valor de cada parcela e o total no Mercado Pago antes de pagar.</p>
        <button className="botao" disabled={ocupado} onClick={async () => {
          setOcupado(true)
          try { await consultar('iniciar') } finally { setOcupado(false) }
        }}>{ocupado ? 'Abrindo pagamento…' : estado === 'pendente' ? 'Voltar ao pagamento' : 'Pagar com Mercado Pago'}</button>
      </>}
      {oferta === null && estado === 'sem_checkout' && <Link to="/inscricao">Consultar a oferta do ciclo</Link>}
      {estado === 'indisponivel' && <p role="alert">As matrículas estão indisponíveis neste momento.</p>}
      {(estado === 'erro' || (erroOferta && estado === 'sem_checkout')) && <div><p role="alert">Não foi possível consultar a matrícula agora.</p>
        <button className="botao-texto" onClick={() => window.location.reload()}>Tentar novamente</button></div>}
    </section>
  )
}
