import { createClient } from 'npm:@supabase/supabase-js@2'
import { criarMercadoPagoColmeia } from './mercado-pago-colmeia.mjs'
import { conferirOrder } from './mercado-pago-orders.mjs'

const headers = {
  'Access-Control-Allow-Origin': 'https://polinizando.com',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
}
const json = (data: object, status = 200) => Response.json(data, { status, headers })
const banco = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function rpc(nome: string, dados = {}) {
  const { data, error } = await banco.rpc(nome, dados)
  if (error) throw new Error(nome)
  return data
}

async function confirmar(mp: ReturnType<typeof criarMercadoPagoColmeia>, config: Record<string, string>, matricula: Record<string, string | number>) {
  const ordem = await mp.consultar(matricula.ordem)
  if (!conferirOrder(ordem, {
    id: matricula.referencia, orderEsperada: matricula.ordem, totalCentavos: matricula.valor,
    contaRecebedora: config.conta, aplicacao: config.aplicacao, producao: true,
  })) return false
  return await rpc('colmeia_liberar_matricula', {
    checkout: matricula.referencia, ordem: matricula.ordem, valor: matricula.valor,
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers })
  if (req.method !== 'POST') return json({}, 405)

  try {
    if (new URL(req.url).pathname.endsWith('/reconciliar')) {
      const config = await rpc('caminho_mp_configuracao')
      if (!config?.cron || req.headers.get('authorization') !== 'Bearer ' + config.cron) return json({}, 403)
      const mp = criarMercadoPagoColmeia({ token: config.token, producao: true })
      const pendentes = await rpc('colmeia_checkout_pendentes')
      await Promise.allSettled(pendentes.map((matricula: Record<string, string | number>) => confirmar(mp, config, matricula)))
      return json({ consultadas: pendentes.length })
    }

    const { acao, conta, prova } = await req.json()
    const cadastro = acao === 'cadastro'
    if (!cadastro && acao !== 'iniciar' && acao !== 'consultar') return json({}, 400)
    const iniciar = acao !== 'consultar'
    let identificador: string
    if (cadastro) {
      if (typeof conta !== 'string' || !/^[0-9a-f-]{36}$/.test(conta)
        || typeof prova !== 'string' || !/^[0-9a-f-]{36}$/.test(prova)) return json({}, 400)
      identificador = conta
    } else {
      const token = req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
      if (!token) return json({}, 401)
      const { data: { user }, error } = await banco.auth.getUser(token)
      if (error || !user?.email_confirmed_at) return json({}, 401)
      identificador = user.id
    }
    const configuracao = await rpc('caminho_mp_configuracao')
    if (!configuracao?.token || !configuracao.conta || !configuracao.aplicacao) return json({}, 503)

    const [matricula] = await rpc('colmeia_preparar_checkout', { conta: identificador, iniciar, prova: cadastro ? prova : null })
    if (!matricula) return json({ estado: iniciar ? 'indisponivel' : 'sem_checkout' })
    if (matricula.confirmado) return json({ estado: 'confirmado' })

    const mp = criarMercadoPagoColmeia({ token: configuracao.token, producao: true })
    if (matricula.ordem) {
      if (await confirmar(mp, configuracao, matricula)) return json({ estado: 'confirmado' })
      return json({ estado: 'pendente', ...(iniciar && { url: matricula.url }) })
    }

    if (!iniciar) return json({ estado: 'sem_checkout' })
    const pedido = await mp.criar({
      id: matricula.referencia, email: matricula.email, precoCentavos: matricula.valor, titulo: matricula.titulo,
    })
    if (!await rpc('colmeia_salvar_checkout', {
      checkout: matricula.referencia, ordem: pedido.id, url: pedido.pagamento,
    })) throw new Error('colmeia_salvar_checkout')

    return json({ estado: 'pendente', url: pedido.pagamento })
  } catch {
    return json({ estado: 'erro' }, 502)
  }
})
