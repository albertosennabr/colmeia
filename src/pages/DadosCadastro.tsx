import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export function DadosCadastro() {
  const [pronto, setPronto] = useState<boolean | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    void supabase.rpc('colmeia_tem_documento').then(({ data, error }) => {
      if (error) setErro('Não foi possível consultar o cadastro. Atualize a página para tentar de novo.')
      else setPronto(data === true)
    })
  }, [])

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (enviando) return
    const cpf = String(new FormData(evento.currentTarget).get('cpf')).replace(/\D/g, '')
    if (cpf.length !== 11) {
      setErro('Informe os 11 dígitos do CPF.')
      return
    }
    setEnviando(true)
    setErro('')
    try {
      const { error } = await supabase.rpc('colmeia_salvar_documento', { documento: cpf })
      if (error) {
        setErro(error.code === '22023' ? 'Confira os números do CPF.' : 'Não foi possível salvar o CPF. Tente de novo.')
        return
      }
      setPronto(true)
    } catch {
      setErro('Não foi possível salvar o CPF. Tente de novo.')
    } finally {
      setEnviando(false)
    }
  }

  if (pronto) return <p role="status">Documento cadastrado.</p>
  if (pronto === null) return erro ? <p role="alert">{erro}</p> : <p role="status">Consultando cadastro…</p>

  return (
    <form className="cartao" onSubmit={salvar}>
      <h2>Complete seu cadastro</h2>
      <p>Informe seu CPF para identificação na matrícula.</p>
      <label htmlFor="cadastro-cpf">CPF</label>
      <input className="entrada" id="cadastro-cpf" name="cpf" inputMode="numeric" maxLength={14} required placeholder="000.000.000-00" />
      {erro && <p role="alert">{erro}</p>}
      <button className="botao" disabled={enviando}>{enviando ? 'Salvando…' : 'Salvar documento'}</button>
    </form>
  )
}
