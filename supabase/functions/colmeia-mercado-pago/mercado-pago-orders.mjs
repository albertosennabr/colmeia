// Servidor: Checkout Pro / Orders API. Não ativa o botão público por si só.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const orderId=/^ORD(?:TST)?[A-Z0-9]{20,40}$/;
const moeda=n=>(n/100).toFixed(2);
export function montarOrder({id,email,precoCentavos,freteCentavos,quantidade=1,retorno}) {
  if(!uuid.test(id)||typeof email!=='string'||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Confira o pedido.');
  if(!Number.isSafeInteger(precoCentavos)||precoCentavos<100||precoCentavos>10000000||!Number.isSafeInteger(freteCentavos)||freteCentavos<0||freteCentavos>1000000) throw new Error('Valores inválidos.');
  if(!Number.isSafeInteger(quantidade)||quantidade<1||quantidade>20)throw new Error('Quantidade inválida.');
  let config;
  if(retorno){const u=new URL(retorno);if(u.origin!=='https://polinizando.com'||u.pathname!=='/caminho-da-beleza/pedido.html'||!u.searchParams.get('consulta'))throw new Error('Retorno inválido.');config={online:{success_url:u.href,failure_url:u.href,pending_url:u.href,auto_return:'all'}};}
  return {...(config?{config}:{}),type:'online',processing_mode:'manual',capture_mode:'automatic_async',external_reference:id,
    total_amount:moeda(precoCentavos*quantidade+freteCentavos),payer:{email:email.trim().toLowerCase()},
    items:[{title:'Caminho da Beleza – Jogo Terapêutico',quantity:quantidade,unit_price:moeda(precoCentavos)},
      ...(freteCentavos?[{title:'Frete de entrega — Correios',quantity:1,unit_price:moeda(freteCentavos)}]:[])],
  };
}
function identidadeOrder(order,{id,orderEsperada,totalCentavos,contaRecebedora,aplicacao,producao}) {
  const ambienteCorreto=producao===true?!String(order?.id).startsWith('ORDTST'):producao===false&&String(order?.id).startsWith('ORDTST');
  return uuid.test(id)&&orderId.test(orderEsperada)&&order?.id===orderEsperada&&ambienteCorreto&&
    /^\d+$/.test(String(contaRecebedora))&&/^\d+$/.test(String(aplicacao))&&
    order.external_reference===id&&String(order.user_id)===String(contaRecebedora)&&String(order.integration_data?.application_id)===String(aplicacao)&&
    order.type==='online'&&order.processing_mode==='manual'&&order.country_code==='BRA'&&order.currency==='BRL'&&
    Number.isSafeInteger(totalCentavos)&&totalCentavos>0&&order.total_amount===moeda(totalCentavos);
}
export function conferirOrder(order,esperado) {
 return identidadeOrder(order,esperado)&&order.total_paid_amount===moeda(esperado.totalCentavos)&&order.status==='processed'&&order.status_detail==='accredited';
}
export function classificarOrder(order,esperado) {
 if(!identidadeOrder(order,esperado))return null;
 if(conferirOrder(order,esperado))return 'pago';
 if(order.status==='processed'&&order.status_detail==='partially_refunded')return 'estornado_parcial';
 if(order.status==='refunded'&&order.status_detail==='refunded')return 'estornado';
 if(order.status==='canceled'&&order.status_detail==='canceled')return 'cancelado';
 if(order.status==='processing')return 'em_analise';
 if(['created','failed','action_required'].includes(order.status))return 'aguardando';
 return null;
}
export function criarMercadoPagoOrders({token,producao=false,fetchImpl=fetch,montarPedido=montarOrder}) {
  if(typeof token!=='string'||!token.trim()||/\s/.test(token)||typeof producao!=='boolean') throw new Error('Configure a conexão Mercado Pago.');
  async function chamar(path,body,idempotencia) {
    const resposta=await fetchImpl('https://api.mercadopago.com'+path,{
      method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...(idempotencia?{'X-Idempotency-Key':idempotencia}:{})},
      ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000),redirect:'error',
    });
    if(!resposta.ok) {
      const dados=await resposta.json().catch(()=>({}));
      const codigo=String(dados.error||dados.code||'').replace(/[^a-zA-Z0-9_.-]/g,'').slice(0,90);
      const falha=new Error('Não foi possível consultar o Mercado Pago.');
      const limpar=valor=>String(valor||'').replaceAll(token,'[credencial]').replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[email]').slice(0,350);
      falha.diagnostico={status:resposta.status,codigo,validacoes:Array.isArray(dados.errors)?dados.errors.map(e=>({codigo:String(e.code||e.error||'').replace(/[^a-zA-Z0-9_.-]/g,'').slice(0,90),motivo:limpar(e.message)})):[]};
      throw falha;
    }
    return resposta.json();
  }
  return {
    async criar(input) {
      const body=montarPedido(input);
      const order=await chamar('/v1/orders',body,input.id);
      const url=new URL(order.checkout_url);
      if(!orderId.test(order.id)||url.origin!=='https://www.mercadopago.com.br'||url.pathname!=='/checkout/v1/redirect'||url.username||url.password||url.searchParams.get('order_id')!==order.id||order.external_reference!==input.id||order.currency!=='BRL'||order.total_amount!==body.total_amount||String(order.id).startsWith('ORDTST')===producao) throw new Error('Checkout inválido.');
      return {id:order.id,pagamento:url.href};
    },
    async consultar(id) {if(!orderId.test(id)) throw new Error('Pedido inválido.');return chamar('/v1/orders/'+id);},
    async conta() {const conta=await chamar('/users/me');return {id:String(conta.id),pais:conta.site_id};},
  };
}
