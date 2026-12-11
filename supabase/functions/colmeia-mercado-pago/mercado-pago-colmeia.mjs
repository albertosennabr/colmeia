import { criarMercadoPagoOrders } from './mercado-pago-orders.mjs';

export function criarMercadoPagoColmeia(config) {
  return criarMercadoPagoOrders({ ...config, montarPedido: montarMatricula });
}

function montarMatricula({ id, email, precoCentavos, titulo }) {
  const referenciaValida = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  const emailValido = typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  if (!referenciaValida || !emailValido || typeof titulo !== 'string' || !titulo.trim() || precoCentavos !== 54800) {
    throw new Error('Dados da matrícula inválidos.');
  }
  const valor = (precoCentavos / 100).toFixed(2);
  const retorno = 'https://polinizando.com/colmeia/#/retorno-da-compra';
  return {
    type: 'online',
    processing_mode: 'manual',
    capture_mode: 'automatic_async',
    external_reference: id,
    total_amount: valor,
    payer: { email: email.trim().toLowerCase() },
    config: {
      online: { success_url: retorno, pending_url: retorno, failure_url: retorno, auto_return: 'all' },
      payment_method: { max_installments: 12, installments_cost: 'buyer', installments: { interest_free: { type: 'none' } } },
    },
    items: [{ title: `Colmeia — ${titulo.trim()}`, quantity: 1, unit_price: valor }],
  };
}
