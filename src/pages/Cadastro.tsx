import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Marca } from '../components/Layout'
import { supabase } from '../lib/supabase'

export function Cadastro() {
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [erro, setErro] = useState('')

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (enviando) return
    const campos = new FormData(evento.currentTarget)
    const nome = String(campos.get('nome')).trim()
    if (nome.split(/\s+/).length < 2) {
      setErro('Informe seu nome completo.')
      return
    }
    setEnviando(true)
    setErro('')
    try {
      const { data, error } = await supabase.auth.signUp({
        email: String(campos.get('email')).trim(),
        password: String(campos.get('senha')),
        options: {
          data: { origem_cadastro_colmeia: true, nome },
          emailRedirectTo: window.location.origin + window.location.pathname,
        },
      })
      if (error) throw error
      if (data.session) window.location.hash = '/inicio'
      else setEnviado(true)
    } catch {
      setErro('Não foi possível criar a conta. Confira o e-mail e a senha ou tente entrar se já tiver uma conta.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="oferta-colmeia">
      <header className="oferta-colmeia-topo">
        <Marca claro={false} link={false} />
        <Link to="/entrar">Já tenho conta</Link>
      </header>
      <div className="grade-2">
        <section className="oferta-colmeia-capa">
          <h1>Crie sua conta na Colmeia</h1>
          <p>Você já pode criar seu acesso. A matrícula no ciclo será feita quando as inscrições abrirem.</p>
        </section>
        {enviado ? (
          <section className="cartao" role="status">
            <h2>Confira seu e-mail</h2>
            <p>Se o endereço puder ser cadastrado, você receberá um link para confirmar sua conta.</p>
            <Link to="/entrar">Ir para o login</Link>
          </section>
        ) : (
          <form className="cartao" onSubmit={enviar}>
            <label htmlFor="cadastro-nome">Nome completo</label>
            <input className="entrada" id="cadastro-nome" name="nome" autoComplete="name" required maxLength={150} />
            <label htmlFor="cadastro-email">E-mail</label>
            <input className="entrada" id="cadastro-email" name="email" type="email" autoComplete="email" required maxLength={254} />
            <label htmlFor="cadastro-senha">Senha</label>
            <input className="entrada" id="cadastro-senha" name="senha" type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
            <p className="suave">Use pelo menos 8 caracteres.</p>
            <p className="suave">Depois de confirmar o e-mail, informe seu CPF na área da conta.</p>
            {erro && <p role="alert">{erro}</p>}
            <button className="botao" disabled={enviando}>{enviando ? 'Criando conta…' : 'Criar conta'}</button>
          </form>
        )}
      </div>
    </main>
  )
}
