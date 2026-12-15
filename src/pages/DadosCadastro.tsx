import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export function DadosCadastro() {
  const [pronto, setPronto] = useState<boolean | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [pais, setPais] = useState('BR')
  const [temCpf, setTemCpf] = useState(false)

  useEffect(() => {
    void Promise.all([supabase.rpc('colmeia_tem_documento'), supabase.rpc('colmeia_tem_endereco')]).then(([doc, endereco]) => {
      if (doc.error || endereco.error) setErro('Não foi possível consultar o cadastro. Atualize a página para tentar de novo.')
      else {
        setTemCpf(doc.data === true)
        setPronto(endereco.data === true)
      }
    })
  }, [])

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (enviando) return
    const dados = new FormData(evento.currentTarget)
    const cpf = String(dados.get('cpf') ?? '').replace(/\D/g, '')
    if (pais === 'BR' && !temCpf && cpf.length !== 11) {
      setErro('Informe os 11 dígitos do CPF.')
      return
    }
    setEnviando(true)
    setErro('')
    try {
      const { error } = await supabase.rpc('colmeia_salvar_endereco', {
        pais, cpf, endereco: String(dados.get('endereco')), cidade: String(dados.get('cidade')), codigo_postal: String(dados.get('codigo_postal')),
      })
      if (error) {
        setErro(error.code === '22023' ? 'Confira os números do CPF.' : 'Não foi possível salvar os dados. Confira os campos e tente de novo.')
        return
      }
      setPronto(true)
    } catch {
      setErro('Não foi possível salvar os dados. Tente de novo.')
    } finally {
      setEnviando(false)
    }
  }

  if (pronto) return <p role="status">Dados de cadastro salvos.</p>
  if (pronto === null) return erro ? <p role="alert">{erro}</p> : <p role="status">Consultando cadastro…</p>

  return (
    <form className="cartao" onSubmit={salvar}>
      <h2>Complete seu cadastro</h2>
      <label htmlFor="cadastro-pais">País</label>
      <select className="entrada" id="cadastro-pais" value={pais} onChange={e => setPais(e.target.value)}>
        <option value="BR">Brasil</option>
        <option value="PT">Portugal</option>
      </select>
      {pais === 'BR' && !temCpf && <>
        <label htmlFor="cadastro-cpf">CPF</label>
        <input className="entrada" id="cadastro-cpf" name="cpf" inputMode="numeric" maxLength={14} required placeholder="000.000.000-00" />
      </>}
      <label htmlFor="cadastro-endereco">Endereço, número e complemento</label>
      <input className="entrada" id="cadastro-endereco" name="endereco" autoComplete="street-address" required minLength={3} maxLength={160} />
      <label htmlFor="cadastro-cidade">Cidade ou localidade</label>
      <input className="entrada" id="cadastro-cidade" name="cidade" autoComplete="address-level2" required minLength={2} maxLength={100} />
      <label htmlFor="cadastro-postal">{pais === 'BR' ? 'CEP' : 'Código postal'}</label>
      <input className="entrada" id="cadastro-postal" name="codigo_postal" autoComplete="postal-code" required minLength={4} maxLength={12} />
      {erro && <p role="alert">{erro}</p>}
      <button className="botao" disabled={enviando}>{enviando ? 'Salvando…' : 'Salvar dados'}</button>
    </form>
  )
}
