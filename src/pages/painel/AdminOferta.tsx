import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import { useColmeia } from '../../lib/contexto'
import { valorEmReais } from '../../lib/inscricoes'

type OfertaAdmin = { ciclo_id: number; valor_centavos: number; aberta: boolean }

export function AdminOferta() {
  const { ciclos } = useColmeia()
  const [ofertas, setOfertas] = useState<OfertaAdmin[] | null>(null)
  const [ciclo, setCiclo] = useState('')
  const [valor, setValor] = useState('')
  const [estado, setEstado] = useState('')
  const [ocupada, setOcupada] = useState(false)

  useEffect(() => {
    let ativa = true
    void supabase.rpc('colmeia_listar_ofertas_admin').then(({ data, error }) => {
      if (!ativa) return
      if (error) setEstado('Não foi possível carregar as ofertas. Reabra a aba para tentar novamente.')
      else setOfertas(data ?? [])
    })
    return () => { ativa = false }
  }, [])

  const oferta = ofertas?.find((item) => String(item.ciclo_id) === ciclo)

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!ciclo || !ofertas || oferta?.aberta || ocupada) return
    const entrada = valor.trim().replace(',', '.')
    const centavos = Math.round(Number(entrada) * 100)
    if (!/^\d{1,6}(\.\d{1,2})?$/.test(entrada) || centavos < 100 || centavos > 10000000) {
      setEstado('Informe um valor entre R$ 1,00 e R$ 100.000,00, com até duas casas decimais.')
      return
    }
    setOcupada(true)
    setEstado('')
    try {
      const cicloId = Number(ciclo)
      const { error } = await supabase.rpc('colmeia_salvar_oferta_rascunho', { ciclo: cicloId, valor: centavos })
      if (error) throw error
      setOfertas([...ofertas.filter((item) => item.ciclo_id !== cicloId), { ciclo_id: cicloId, valor_centavos: centavos, aberta: false }])
      setEstado('Rascunho salvo. Inscrições fechadas.')
    } catch {
      setEstado('Não foi possível salvar. Reabra a aba para conferir o estado da oferta.')
    } finally {
      setOcupada(false)
    }
  }

  return (
    <form className="cartao" onSubmit={salvar}>
      <h2>Preço da inscrição</h2>
      <p className="suave">Selecione um ciclo para consultar o preço em vigor ou definir o preço de uma oferta em rascunho.</p>
      <label htmlFor="oferta-ciclo">Ciclo</label>
      <select id="oferta-ciclo" className="entrada" value={ciclo} disabled={!ofertas || ocupada} required onChange={(evento) => {
        const id = evento.target.value
        const atual = ofertas?.find((item) => String(item.ciclo_id) === id)
        setCiclo(id)
        setValor(atual ? (atual.valor_centavos / 100).toFixed(2).replace('.', ',') : '')
        setEstado('')
      }}>
        <option value="">Selecione um ciclo</option>
        {ciclos.map((item) => <option key={item.id} value={item.id}>{item.titulo}</option>)}
      </select>
      {oferta?.aberta ? <p>Oferta aberta por {valorEmReais(oferta.valor_centavos)}.</p> : (
        <>
          <label htmlFor="oferta-valor">Valor em reais</label>
          <input id="oferta-valor" className="entrada" inputMode="decimal" value={valor} maxLength={9} required disabled={!ciclo || ocupada} onChange={(evento) => setValor(evento.target.value)} />
          <button className="botao" type="submit" disabled={!ciclo || !ofertas || ocupada}>{ocupada ? 'Salvando…' : 'Salvar rascunho'}</button>
        </>
      )}
      {estado && <p role="status">{estado}</p>}
    </form>
  )
}
