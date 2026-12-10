const elemento = (tag, texto, classe) => {
  const el = document.createElement(tag);
  if (texto !== undefined) el.textContent = texto;
  if (classe) el.className = classe;
  return el;
};
const dinheiro = valor => (valor / 100).toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
const quando = valor => new Date(valor).toLocaleString('pt-BR', {dateStyle:'short',timeStyle:'short'});
export const situacoesPedido = {em_aberto:'Em aberto',pagamento_nao_recebido:'Pagamento não recebido',cancelado:'Pedido cancelado',na_lixeira:'Na lixeira'};
export const pagamentosPedido = {aguardando:'Aguardando pagamento',em_analise:'Em análise',pago:'Pago',cancelado:'Cancelado',estornado:'Estornado',estornado_parcial:'Estorno parcial'};
const envios = {aguardando_pagamento:'Aguardando pagamento',preparando:'Preparando envio',postado:'Pedido enviado',entregue:'Pedido concluído',cancelado:'Envio cancelado'};

function campoResumo(titulo, valor) {
  const campo = elemento('div', undefined, 'pedido-campo');
  campo.append(elemento('dt', titulo), elemento('dd', valor || 'Não informado'));
  return campo;
}

function abrirGestao(pedido, {gestor, salvar}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'confirm pedido-conferencia pedido-gestao';
  dialog.setAttribute('aria-labelledby', 'pedido-gestao-titulo');
  dialog.innerHTML = `<div class="pedido-dialog-header"><p class="pedido-kicker">DETALHES DO PEDIDO</p><h2 id="pedido-gestao-titulo"></h2></div>
    <dl class="pedido-detalhes"></dl><form>
    <label>Ação<select name="acao" required></select></label>
    <div data-confirmacao hidden><label>Valor pago em reais<input name="total" type="number" min="0.01" step="0.01"></label>
    <label class="pedido-conferido"><input name="conferido" type="checkbox"> Conferi o pagamento aprovado na conta PagBank.</label></div>
    <label>Observação<textarea name="observacao" maxlength="2000" rows="3" placeholder="Anote informações para acompanhar este pedido."></textarea></label>
    <p class="pedido-ajuda" data-ajuda></p><p role="status"></p>
    <div class="pedido-dialog-footer"><button type="button" class="secondary" data-fechar>Fechar</button><button type="submit">Salvar alteração</button></div></form>`;
  dialog.querySelector('h2').textContent = pedido.nome;
  const detalhes = dialog.querySelector('dl');
  const endereco = pedido.endereco || {};
  detalhes.append(campoResumo('E-mail', pedido.email), campoResumo('WhatsApp', pedido.telefone),
    campoResumo('Forma de pagamento', pedido.provedor === 'mercado_pago' ? 'Mercado Pago · confirmação automática' : 'PagBank · conferência manual'),
    campoResumo('Quantidade', String(pedido.quantidade || 1) + ((pedido.quantidade || 1) === 1 ? ' jogo' : ' jogos')),
    campoResumo('Valor por unidade', dinheiro(pedido.unitario_centavos)),
    campoResumo('Valor do pedido', dinheiro(pedido.total_centavos)),
    campoResumo('Pagamento', pagamentosPedido[pedido.pagamento_status] || pedido.pagamento_status),
    campoResumo('Entrega', envios[pedido.envio_status] || pedido.envio_status),
    campoResumo('Recebido em', quando(pedido.criado_em)));
  if (Number.isInteger(pedido.frete_centavos)) detalhes.append(campoResumo('Frete', dinheiro(pedido.frete_centavos) + (endereco.servico ? ' · ' + endereco.servico : '')));
  const entrega = campoResumo('Endereço de entrega', [endereco.rua,endereco.numero,endereco.complemento,endereco.bairro,endereco.cidade,endereco.uf,endereco.cep].filter(Boolean).join(' · '));
  entrega.classList.add('pedido-campo-inteiro');
  detalhes.append(entrega);
  if (pedido.confirmado_em) detalhes.append(campoResumo('Pagamento conferido em', quando(pedido.confirmado_em)));
  const form = dialog.querySelector('form');
  let enviando = false;
  const fechar = () => {if (!enviando) {dialog.close();dialog.remove();}};
  dialog.querySelector('[data-fechar]').addEventListener('click', fechar);
  dialog.addEventListener('cancel', evento => {evento.preventDefault();fechar();});
  if (!gestor) {
    if (pedido.observacao) detalhes.append(campoResumo('Observação', pedido.observacao));
    form.replaceChildren(elemento('button', 'Fechar'));
    form.firstChild.type = 'button';
    form.firstChild.addEventListener('click', fechar);
  } else {
    const disponivel = !pedido.excluido_em && pedido.acompanhamento_status !== 'cancelado';
    const opcoes = pedido.excluido_em ? [['restaurar','Restaurar pedido']] : [
      ['anotar','Atualizar observação'],
      ...(disponivel && pedido.origem === 'link' && pedido.pagamento_status === 'aguardando' ? [['confirmar','Confirmar pagamento']] : []),
      ...(disponivel && pedido.pagamento_status === 'pago' && ['aguardando_pagamento','preparando'].includes(pedido.envio_status) ? [['enviar','Marcar como enviado']] : []),
      ...(disponivel && pedido.pagamento_status === 'pago' && pedido.envio_status === 'postado' ? [['concluir','Marcar como concluído']] : []),
      ...(!['pago','estornado','estornado_parcial'].includes(pedido.pagamento_status) ? [['nao_recebido','Pagamento não recebido']] : []),
      ...(pedido.acompanhamento_status !== 'cancelado' ? [['cancelar','Cancelar pedido']] : []),
      ...(pedido.acompanhamento_status !== 'em_aberto' ? [['reabrir','Reabrir acompanhamento']] : []),
      ['lixeira','Mover para a lixeira'],
    ];
    form.elements.acao.replaceChildren(...opcoes.map(([valor,texto]) => new Option(texto,valor)));
    form.elements.observacao.value = pedido.observacao || '';
    form.elements.total.value = (pedido.total_centavos / 100).toFixed(2);
    const atualizarAcao = () => {
      const acao = form.elements.acao.value;
      const confirmar = acao === 'confirmar';
      dialog.querySelector('[data-confirmacao]').hidden = !confirmar;
      form.elements.total.required = confirmar;
      form.elements.conferido.required = confirmar;
      const ajudas = {confirmar:'Confira o pagamento na conta PagBank antes de salvar.',enviar:'Registre o envio depois de postar o jogo.',concluir:'Conclua quando a entrega estiver finalizada.',cancelar:'O cancelamento organiza o pedido no painel. Eventual estorno deve ser feito na conta que recebeu o pagamento.',lixeira:'O pedido pode ser restaurado. O contato permanece disponível para acompanhamento.'};
      dialog.querySelector('[data-ajuda]').textContent = ajudas[acao] || '';
    };
    form.elements.acao.addEventListener('change', atualizarAcao);
    atualizarAcao();
    form.addEventListener('submit', async evento => {
      evento.preventDefault();
      if (enviando) return;
      const confirmar = form.elements.acao.value === 'confirmar';
      const total = confirmar ? Math.round(Number(form.elements.total.value) * 100) : null;
      const status = dialog.querySelector('[role=status]');
      if (confirmar && total !== pedido.total_centavos) {status.textContent = 'O valor pago deve conferir com o valor do pedido.';return;}
      const dados = {p_id:pedido.id,p_acao:form.elements.acao.value,p_revisao:pedido.revisao,p_observacao:form.elements.observacao.value,p_total:total};
      enviando = true;
      status.textContent = 'Salvando…';
      [...form.elements].forEach(el => el.disabled = true);
      try {await salvar(dados);enviando = false;fechar();}
      catch (erro) {status.textContent = erro.message;}
      finally {enviando = false;[...form.elements].forEach(el => el.disabled = false);}
    });
  }
  document.body.append(dialog);
  dialog.showModal();
}

export function criarCartaoPedido(pedido, opcoes) {
  const card = elemento('article', undefined, 'pedido-card');
  const cabecalho = elemento('div', undefined, 'pedido-card-header');
  const cliente = elemento('div');
  cliente.append(elemento('p', `#${pedido.id.slice(0,8).toUpperCase()} · ${quando(pedido.criado_em)}`, 'pedido-kicker'), elemento('h3', pedido.nome));
  cabecalho.append(cliente, elemento('strong', dinheiro(pedido.total_centavos), 'pedido-valor'));
  const etiquetas = elemento('div', undefined, 'pedido-etiquetas');
  etiquetas.append(elemento('span', pagamentosPedido[pedido.pagamento_status] || pedido.pagamento_status, 'pedido-etiqueta'));
  let acompanhamento = envios[pedido.envio_status] || pedido.envio_status;
  if (pedido.excluido_em) acompanhamento = 'Na lixeira';
  else if (pedido.acompanhamento_status && pedido.acompanhamento_status !== 'em_aberto') acompanhamento = situacoesPedido[pedido.acompanhamento_status] || pedido.acompanhamento_status;
  if (acompanhamento !== pagamentosPedido[pedido.pagamento_status]) etiquetas.append(elemento('span', acompanhamento, 'pedido-etiqueta pedido-etiqueta-suave'));
  const contato = elemento('dl', undefined, 'pedido-contato');
  contato.append(campoResumo('Jogos', String(pedido.quantidade || 1)), campoResumo('E-mail', pedido.email), campoResumo('WhatsApp', pedido.telefone));
  const rodape = elemento('div', undefined, 'pedido-card-footer');
  if (pedido.observacao) rodape.append(elemento('p', pedido.observacao.length > 150 ? pedido.observacao.slice(0,150) + '…' : pedido.observacao, 'pedido-nota'));
  const abrir = elemento('button', opcoes.gestor ? 'Gerir pedido' : 'Ver pedido');
  abrir.type = 'button';
  abrir.addEventListener('click', () => abrirGestao(pedido, opcoes));
  rodape.append(abrir);
  card.append(cabecalho, etiquetas, contato, rodape);
  return card;
}
