import { useState, type FormEvent } from 'react'
import { useColmeia } from '../../lib/contexto'
import { supabase } from '../../lib/supabase'

export function AdminConvites() {
  const { ciclos } = useColmeia()
  const [link, setLink] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [ocupada, setOcupada] = useState(false)

  async function gerar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const dados = new FormData(evento.currentTarget)
    setLink('')
    setMensagem('')
    setOcupada(true)
    try {
      const campos = { ciclo: Number(dados.get('ciclo')), destinataria: String(dados.get('email')) }
      const revogar = (evento.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'revogar'
      if (revogar) {
        const { data, error } = await supabase.rpc('colmeia_revogar_convite', campos)
        setMensagem(error ? 'Não foi possível cancelar o convite.' : data ? 'Convite pendente cancelado.' : 'Nenhum convite pendente para este e-mail e ciclo.')
        return
      }
      const { data, error } = await supabase.rpc('colmeia_criar_convite', campos)
      if (error) setMensagem('Não foi possível gerar o convite. Confira os dados e tente novamente.')
      else if (!data) setMensagem('Esta aluna já resgatou o acesso ao ciclo.')
      else setLink(new URL('#/cadastro?convite=' + data, window.location.href).href)
    } finally {
      setOcupada(false)
    }
  }

  return <details className="cartao">
    <summary>Gerar convite de cortesia</summary>
    <form className="secao" onSubmit={gerar}>
      <p>O convite vale por 30 dias para o e-mail informado. Um novo link substitui o anterior enquanto o convite estiver pendente.</p>
      <label htmlFor="convite-ciclo">Ciclo</label>
      <select className="entrada" id="convite-ciclo" name="ciclo" required defaultValue="">
        <option value="" disabled>Selecione o ciclo</option>
        {ciclos.map(ciclo => <option key={ciclo.id} value={ciclo.id}>{ciclo.titulo}</option>)}
      </select>
      <label htmlFor="convite-email">E-mail da aluna</label>
      <input className="entrada" id="convite-email" name="email" type="email" required maxLength={254} />
      <button className="botao" disabled={ocupada}>{ocupada ? 'Gerando…' : 'Gerar link'}</button>
      <button className="botao botao-claro" type="submit" value="revogar" disabled={ocupada}>Cancelar convite pendente</button>
      {mensagem && <p role="status">{mensagem}</p>}
      {link && <>
        <label htmlFor="convite-url">Link para enviar à aluna</label>
        <input className="entrada" id="convite-url" readOnly value={link} onFocus={e => e.currentTarget.select()} />
      </>}
    </form>
  </details>
}
