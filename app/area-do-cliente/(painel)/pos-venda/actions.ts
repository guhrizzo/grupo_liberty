'use server'

import { revalidatePath } from 'next/cache'
import { adminDb } from '@/utils/firebase/admin'
import { ativarPosVenda, cancelarPosVenda } from '@/utils/pos-venda/cobranca'
import { carregarCatalogo } from '@/utils/pos-venda/catalogo'
import { planoDoServico } from '@/utils/pos-venda/catalogo-modelo'
import { hojePosVenda, idPosVendaValido, servicoValido, servicosInclusos, type ContratoPosVenda } from '@/utils/pos-venda/modelo'
import { clienteComPosVenda, contratosPosVenda, registrarSolicitacao, veiculosPosVenda } from '@/utils/pos-venda/repositorio'
import { vendaPosVenda } from '@/utils/pos-venda/vinculo'
import { cancelarContratoMP, contratarPacote, contratoEhMP, sincronizarContratoMP } from '@/utils/pos-venda/mercadopago'
import { modalidadeValida, pacoteValido } from '@/utils/pos-venda/pacotes'
import { pagamentoCheckoutValido, type ResultadoCheckout } from '@/utils/pos-venda/checkout-modelo'

function atualizarPaginas() {
  revalidatePath('/area-do-cliente/pos-venda')
  revalidatePath('/dashboard/pos-venda')
}

export async function solicitarServicoPosVenda(veiculoId: string, servico: string) {
  const cliente = await clienteComPosVenda()
  if (!cliente || !idPosVendaValido(veiculoId) || !servicoValido(servico)) return { erro: 'Solicitação inválida.' }
  // Disponibilidade definida no catálogo: serviço desligado não aceita novas solicitações.
  if (planoDoServico(await carregarCatalogo(), servico)?.disponivel === false) return { erro: 'Este serviço não está disponível no momento.' }
  try {
    const resposta = await registrarSolicitacao(cliente, veiculoId, servico)
    atualizarPaginas()
    return resposta
  } catch {
    return { erro: 'Não foi possível registrar a solicitação.' }
  }
}

export async function aceitarServicoPosVenda(id: string, propostaId: string, aceitaTermos: boolean, autorizaRastreamento: boolean) {
  const cliente = await clienteComPosVenda()
  if (!cliente || !idPosVendaValido(id) || !idPosVendaValido(propostaId) || aceitaTermos !== true) return { erro: 'Proposta indisponível.' }

  try {
    const aceito = await adminDb.runTransaction(async (tx) => {
      const ref = contratosPosVenda().doc(id)
      const pedido = (await tx.get(ref)).data() as ContratoPosVenda | undefined
      if (pedido?.documento !== cliente.documento || pedido.situacao !== 'proposta' ||
        pedido.proposta?.id !== propostaId || pedido.proposta.vencimento < hojePosVenda()) return false
      const venda = vendaPosVenda((await tx.get(veiculosPosVenda().doc(pedido.veiculoId))).data())
      if (venda?.vinculo !== pedido.vinculo || venda.documento !== cliente.documento) return false
      const temRastreamento = servicosInclusos(pedido.servico).includes('rastreamento')
      if (temRastreamento && autorizaRastreamento !== true) return false
      tx.update(ref, { situacao: 'aceito', aceite: { propostaId, em: new Date().toISOString(), rastreamento: temRastreamento } })
      return true
    })
    if (!aceito) return { erro: 'Confira a proposta, a autorização e o vencimento.' }
    const ativacao = await ativarPosVenda(id)
    atualizarPaginas()
    return ativacao.sucesso
      ? { sucesso: true, mensagem: 'Serviço contratado. Consulte as mensalidades abaixo.' }
      : { sucesso: true, mensagem: 'Aceite registrado. A Liberty ainda precisa confirmar a ativação da cobrança.' }
  } catch {
    atualizarPaginas()
    return { erro: 'Não foi possível concluir agora. Confira a situação antes de tentar novamente.' }
  }
}

export async function cancelarServicoPosVenda(id: string) {
  const cliente = await clienteComPosVenda()
  if (!cliente || !idPosVendaValido(id)) return { erro: 'Contrato indisponível.' }
  const resultado = (await contratoEhMP(id)) ? await cancelarContratoMP(id, cliente.documento) : await cancelarPosVenda(id, cliente.documento)
  atualizarPaginas()
  return resultado
}

/** Compra direta: cria o contrato aguardando pagamento e devolve o link do Mercado Pago. */
export async function contratarPacotePosVenda(veiculoId: string, pacote: string, modalidade: string, autorizaRastreamento: boolean) {
  const cliente = await clienteComPosVenda()
  if (!cliente || !idPosVendaValido(veiculoId) || !pacoteValido(pacote) || !modalidadeValida(modalidade)) return { erro: 'Contratação inválida.' }
  if (planoDoServico(await carregarCatalogo(), pacote === 'seguranca' ? 'juridico' : pacote)?.disponivel === false) return { erro: 'Este serviço não está disponível no momento.' }
  const resposta = await contratarPacote(cliente, veiculoId, pacote, modalidade, autorizaRastreamento === true)
  atualizarPaginas()
  return resposta
}

/** Confere o pagamento no Mercado Pago (volta do checkout ou botão "Conferir pagamento"). */
export async function conferirPagamentoPosVenda(id: string) {
  const cliente = await clienteComPosVenda()
  if (!cliente || !idPosVendaValido(id)) return { erro: 'Contrato indisponível.' }
  try {
    const resposta = await sincronizarContratoMP(id, cliente.documento)
    atualizarPaginas()
    return resposta
  } catch {
    return { erro: 'Não foi possível conferir agora. Tente novamente em instantes.' }
  }
}

/** Checkout transparente: cobra no próprio site. O valor vem do pacote no servidor; do navegador vêm só o método e o token do cartão. */
export async function pagarPacotePosVenda(veiculoId: string, pacote: string, modalidade: string, autorizaRastreamento: boolean, pagamento: unknown): Promise<ResultadoCheckout> {
  const cliente = await clienteComPosVenda()
  if (!cliente || !idPosVendaValido(veiculoId) || !pacoteValido(pacote) || !modalidadeValida(modalidade)) return { erro: 'Contratação inválida.' }
  const dados = pagamentoCheckoutValido(pagamento, modalidade)
  if (!dados) return { erro: 'Confira os dados do pagamento e tente de novo.' }
  if (planoDoServico(await carregarCatalogo(), pacote === 'seguranca' ? 'juridico' : pacote)?.disponivel === false) return { erro: 'Este serviço não está disponível no momento.' }
  const resposta = await contratarPacote(cliente, veiculoId, pacote, modalidade, autorizaRastreamento === true, dados)
  atualizarPaginas()
  return { erro: resposta.erro, contratoId: resposta.contratoId, aprovado: resposta.aprovado, pix: resposta.pix, boleto: resposta.boleto }
}

/** Usado pela tela do Pix e do boleto para saber se o pagamento já foi confirmado. */
export async function situacaoPagamentoPosVenda(id: string): Promise<{ ativo: boolean; cancelado: boolean }> {
  const cliente = await clienteComPosVenda()
  if (!cliente || !idPosVendaValido(id)) return { ativo: false, cancelado: false }
  try {
    await sincronizarContratoMP(id, cliente.documento)
  } catch {
    // A confirmação também chega pelo webhook; a próxima conferência tenta de novo.
  }
  const contrato = (await contratosPosVenda().doc(id).get()).data() as ContratoPosVenda | undefined
  if (contrato?.documento !== cliente.documento) return { ativo: false, cancelado: false }
  if (contrato.situacao === 'ativo') atualizarPaginas()
  return { ativo: contrato.situacao === 'ativo', cancelado: contrato.situacao === 'cancelado' }
}
