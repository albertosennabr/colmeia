import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Marca } from '../components/Layout'
import { supabase } from '../lib/supabase'
import { carregarOferta, valorEmReais, type Oferta } from '../lib/inscricoes'

export function Cadastro() {
  const [params] = useSearchParams()
  const codigo = params.get('convite')
  const convite = codigo && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(codigo) ? codigo : null
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [erro, setErro] = useState('')

  const [oferta, setOferta] = useState<Oferta | null>(null)
  const [consultando, setConsultando] = useState(true)
  const [cadastro, setCadastro] = useState<{ conta: string; prova: string } | null>(null)

  useEffect(() => {
    if (convite) {
      localStorage.setItem('colmeia:convite', convite)
      return
    }
    if (codigo !== null) return
    void carregarOferta().then(setOferta).catch(() => setErro('Não foi possível carregar a oferta. Atualize para tentar novamente.')).finally(() => setConsultando(false))
  }, [codigo, convite])

  async function pagar(dados: { conta: string; prova: string }) {
    const { data, error } = await supabase.functions.invoke('colmeia-mercado-pago', {
      body: { acao: 'cadastro', ...dados },
    })
    if (error || !data?.url) {
      setErro('Não foi possível abrir o pagamento. Tente novamente ou confirme seu e-mail para continuar pela sua conta.')
      return
    }
    const url = new URL(data.url)
    if (url.origin !== 'https://www.mercadopago.com.br' || url.pathname !== '/checkout/v1/redirect') {
      setErro('Não foi possível abrir o pagamento. Tente novamente pela sua conta.')
      return
    }
    window.location.assign(url.href)
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (enviando) return
    if (cadastro) {
      setEnviando(true)
      setErro('')
      try { await pagar(cadastro) } finally { setEnviando(false) }
      return
    }
    const campos = new FormData(evento.currentTarget)
    const nome = String(campos.get('nome')).trim()
    if (nome.split(/\s+/).length < 2) {
      setErro('Informe seu nome completo.')
      return
    }
    setEnviando(true)
    setErro('')
    try {
      const prova = crypto.randomUUID()
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(prova))
      const prova_checkout = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
      const { data, error } = await supabase.auth.signUp({
        email: String(campos.get('email')).trim(),
        password: String(campos.get('senha')),
        options: {
          data: { origem_cadastro_colmeia: true, nome, prova_checkout },
          emailRedirectTo: window.location.origin + window.location.pathname,
        },
      })
      if (error) throw error
      if (data.session) window.location.hash = '/inicio'
      else if (!convite && oferta && data.user?.identities?.length) {
        const dados = { conta: data.user.id, prova }
        setCadastro(dados)
        await pagar(dados)
      } else setEnviado(true)
    } catch {
      setErro('Não foi possível criar a conta. Confira o e-mail e a senha ou tente entrar se já tiver uma conta.')
    } finally {
      setEnviando(false)
    }
  }

  if (codigo !== null && !convite) return <main className="oferta-colmeia">
    <section className="cartao">
      <h1>Link de convite inválido</h1>
      <p>Abra o link completo que você recebeu ou solicite outro à equipe.</p>
    </section>
  </main>

  return (
    <main className="oferta-colmeia">
      <header className="oferta-colmeia-topo">
        <Marca claro={false} link={false} />
        <Link to="/entrar">Já tenho conta</Link>
      </header>
      <div className="grade-2">
        <section className="oferta-colmeia-capa">
          <h1>{convite ? 'Aceite seu convite para a Colmeia' : 'Crie sua conta na Colmeia'}</h1>
          {convite ? <p>Use o e-mail que recebeu o convite. Se já tem conta, entre para vincular o ciclo. O acesso é uma cortesia.</p> : oferta ? <>
            <p><strong>{oferta.titulo}</strong></p>
            <p>{valorEmReais(oferta.valor_centavos)} à vista ou em até 12x no cartão, com juros. Confira o valor das parcelas no Mercado Pago.</p>
            <p>Escolha sua senha e siga para o pagamento. Você pode confirmar o e-mail depois para acessar o ciclo.</p>
          </> : consultando ? <p role="status">Consultando o ciclo disponível…</p> : !erro && <p>Crie sua conta para se matricular quando as inscrições estiverem abertas.</p>}
        </section>
        {enviado ? (
          <section className="cartao" role="status">
            <h2>Confira seu e-mail</h2>
            <p>Se o endereço puder ser cadastrado, você receberá um link para confirmar sua conta.</p>
            <Link to="/entrar">Ir para o login</Link>
          </section>
        ) : (
          <form className="cartao" onSubmit={enviar}>
            {cadastro ? <p>Sua conta foi criada. Continue para o Mercado Pago ou confira o link de confirmação no seu e-mail.</p> : <>
            <label htmlFor="cadastro-nome">Nome completo</label>
            <input className="entrada" id="cadastro-nome" name="nome" autoComplete="name" required maxLength={150} />
            <label htmlFor="cadastro-email">E-mail</label>
            <input className="entrada" id="cadastro-email" name="email" type="email" autoComplete="email" required maxLength={254} />
            <label htmlFor="cadastro-senha">Senha</label>
            <input className="entrada" id="cadastro-senha" name="senha" type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
            <p className="suave">Use pelo menos 8 caracteres.</p>
            </>}
            {erro && <p role="alert">{erro}</p>}
            <button className="botao" disabled={enviando || (!convite && consultando)}>{enviando ? 'Aguarde…' : !convite && oferta ? 'Continuar para o pagamento' : 'Criar conta'}</button>
          </form>
        )}
      </div>
    </main>
  )
}
