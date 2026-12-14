import { useCallback, useEffect, useState } from 'react'
import { HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { chegouPorLinkDeAcesso, supabase, type Ciclo, type Perfil, type Pilar } from './lib/supabase'
import { ContextoColmeia } from './lib/contexto'
import { Layout } from './components/Layout'
import { Entrar } from './pages/Entrar'
import { Inicio } from './pages/Inicio'
import { Proposta } from './pages/Proposta'
import { PaginaPilar } from './pages/Pilar'
import { PaginaCiclo } from './pages/Ciclo'
import { Ciclos } from './pages/Ciclos'
import { Comunidade } from './pages/Comunidade'
import { PaginaPost } from './pages/Post'
import { Biblioteca } from './pages/Biblioteca'
import { PaginaPerfil } from './pages/Perfil'
import { Painel } from './pages/painel/Painel'
import { Inscricao } from './pages/Inscricao'
import { Revisao } from './pages/Revisao'
import { Cadastro } from './pages/Cadastro'
import { Matricula } from './pages/Matricula'
import { DadosCadastro } from './pages/DadosCadastro'
import { Link } from 'react-router-dom'

export default function App() {
  return (
    <HashRouter>
      <RotasPublicas />
    </HashRouter>
  )
}

function RotasPublicas() {
  const navigate = useNavigate()
  const [confirmando, setConfirmando] = useState(chegouPorLinkDeAcesso)

  useEffect(() => {
    if (!confirmando) return
    void supabase.auth.getSession().then(({ data }) => {
      navigate(data.session ? '/inicio' : '/entrar', { replace: true })
      setConfirmando(false)
    })
  }, [confirmando, navigate])

  if (confirmando) return <p className="vazio" role="status">Verificando seu link de acesso.</p>
  return (
      <Routes>
        <Route path="/" element={<Inscricao />} />
        <Route path="/inscricao" element={<Inscricao />} />
        <Route path="/cadastro" element={<Cadastro />} />
        <Route path="/retorno-da-compra" element={
          <main className="oferta-colmeia">
            <section className="cartao">
              <h1>Acompanhe sua matrícula</h1>
              <p>Confirme seu e-mail pelo link que enviamos e entre com a senha que você escolheu.</p>
              <p>Seu acesso será liberado assim que o Mercado Pago aprovar o pagamento. Você pode acompanhar a confirmação pela sua conta.</p>
              <Link to="/inicio" className="botao">Acessar minha conta</Link>
            </section>
          </main>
        } />
        {import.meta.env.DEV && import.meta.env.VITE_COLMEIA_REVISAO === '1' && <Route path="/revisao" element={<Revisao />} />}
        <Route path="*" element={<AreaColmeia />} />
      </Routes>
  )
}

function AreaColmeia() {
  const [convite, setConvite] = useState(() => localStorage.getItem('colmeia:convite'))
  const [resgatando, setResgatando] = useState(false)
  const [erroConvite, setErroConvite] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [sessao, setSessao] = useState<Session | null>(null)
  const [consultaPerfil, setConsultaPerfil] = useState<{ usuaria: string; perfil: Perfil | null; falhou: boolean } | null>(null)
  const [pilares, setPilares] = useState<Pilar[]>([])
  const [ciclos, setCiclos] = useState<Ciclo[]>([])
  const [aviso, setAviso] = useState('')

  useEffect(() => {
    // getSession espera o cliente ler o link de acesso que vem no endereço
    supabase.auth.getSession().then(({ data }) => {
      setSessao(data.session)
      setCarregando(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const usuaria = sessao?.user.id

  const recarregarPerfil = useCallback(async () => {
    if (!usuaria) return
    const { data, error } = await supabase.from('perfis').select('id, nome, admin').eq('id', usuaria).maybeSingle()
    setConsultaPerfil({ usuaria, perfil: data, falhou: Boolean(error) })
  }, [usuaria])

  const recarregarBase = useCallback(async () => {
    const [p, c] = await Promise.all([
      supabase.from('pilares').select('*').order('ordem'),
      supabase.from('ciclos').select('*').order('numero'),
    ])
    setPilares(p.data ?? [])
    setCiclos(c.data ?? [])
  }, [])

  useEffect(() => {
    if (!usuaria) return
    recarregarPerfil()
    recarregarBase()
  }, [usuaria, recarregarPerfil, recarregarBase])

  const liberarAcesso = useCallback(async () => {
    await Promise.all([recarregarPerfil(), recarregarBase()])
  }, [recarregarPerfil, recarregarBase])

  const avisar = useCallback((texto: string) => {
    setAviso(texto)
    window.setTimeout(() => setAviso(''), 2600)
  }, [])

  if (carregando) return <p className="vazio" role="status">Carregando a Colmeia…</p>
  if (!sessao) return <Entrar />

  function fecharConvite() {
    localStorage.removeItem('colmeia:convite')
    setConvite(null)
  }

  async function aceitarConvite() {
    setResgatando(true)
    setErroConvite('')
    try {
      const { data, error } = await supabase.rpc('colmeia_resgatar_convite', { convite })
      if (error || !data) {
        setErroConvite('Confira se você entrou com o e-mail do convite. Se o link expirou, solicite outro à equipe.')
        return
      }
      await liberarAcesso()
      fecharConvite()
      window.location.hash = '/inicio'
    } finally {
      setResgatando(false)
    }
  }

  if (convite) return <main className="oferta-colmeia">
    <section className="cartao">
      <h1>Convite para a Colmeia</h1>
      <p>Você entrou como {sessao.user.email}. Aceite o convite para adicionar o ciclo à sua conta.</p>
      {erroConvite && <p role="alert">{erroConvite}</p>}
      <button className="botao" onClick={aceitarConvite} disabled={resgatando}>{resgatando ? 'Adicionando ciclo…' : 'Aceitar convite'}</button>
      <button className="botao-texto" onClick={() => void supabase.auth.signOut()} disabled={resgatando}>Entrar com outro e-mail</button>
      <button className="botao-texto" onClick={fecharConvite} disabled={resgatando}>Agora não</button>
    </section>
  </main>

  if (!consultaPerfil || consultaPerfil.usuaria !== usuaria) {
    return <p className="vazio" role="status">Carregando seu perfil…</p>
  }

  const { perfil, falhou } = consultaPerfil
  if (!perfil && !falhou && sessao.user.email_confirmed_at && sessao.user.user_metadata.origem_cadastro_colmeia === true) {
    return (
      <main className="oferta-colmeia">
        <section className="oferta-colmeia-capa">
          <h1>Minha matrícula</h1>
          <p>Acompanhe o pagamento e a liberação do seu ciclo.</p>
        </section>
        <section className="cartao">
          <Matricula aoConfirmar={liberarAcesso} />
          <DadosCadastro key={sessao.user.id} />
          <Link to="/inscricao">Conhecer o ciclo Da sombra à luz</Link>
          <button className="botao-texto" onClick={() => supabase.auth.signOut()}>Sair da conta</button>
        </section>
      </main>
    )
  }
  if (!perfil) {
    return (
      <main className="cartao" style={{ maxWidth: 460, margin: '48px auto' }}>
        <h1>{falhou ? 'Seu perfil não carregou' : 'Acesso à Colmeia'}</h1>
        <p>{falhou ? 'Confira a conexão e tente novamente.' : 'Confira com a equipe se este e-mail tem acesso à Colmeia.'}</p>
        {falhou && <button className="botao" onClick={recarregarPerfil}>Tentar novamente</button>}
        <button className="botao-texto" onClick={() => supabase.auth.signOut()}>Sair para usar outro e-mail</button>
      </main>
    )
  }

  return (
    <ContextoColmeia.Provider value={{ sessao, perfil, pilares, ciclos, recarregarPerfil, recarregarBase, avisar }}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/inicio" element={<Inicio />} />
            <Route path="/entrar" element={<Navigate to="/inicio" replace />} />
            <Route path="/proposta" element={<Proposta />} />
            <Route path="/pilar/:slug" element={<PaginaPilar />} />
            <Route path="/ciclo" element={<PaginaCiclo />} />
            <Route path="/ciclo/:numero" element={<PaginaCiclo />} />
            <Route path="/ciclos" element={<Ciclos />} />
            <Route path="/comunidade" element={<Comunidade />} />
            <Route path="/post/:id" element={<PaginaPost />} />
            <Route path="/biblioteca" element={<Biblioteca />} />
            <Route path="/perfil" element={<PaginaPerfil />} />
            <Route path="/painel" element={<Painel />} />
            <Route path="/painel/revisao" element={perfil.admin ? <Revisao /> : <Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      {aviso && <div className="aviso-flutuante" role="status">{aviso}</div>}
    </ContextoColmeia.Provider>
  )
}
