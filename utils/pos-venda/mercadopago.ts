import 'server-only'
import { adminDb } from '@/utils/firebase/admin'
import { URL_SITE } from '@/utils/notificacoes/modelo'
import {
  buscarAssinaturaMP, buscarCobrancaAssinaturaMP, buscarPagamentoMP, cancelarAssinaturaMP, criarAssinaturaMP, criarPreferenciaMP,
  mercadoPagoHabilitado, pagamentosPorReferenciaMP, type PagamentoMP,
} from '@/utils/mercadopago/client'
import { tratarPagamentoInvestimento } from '@/utils/investimentos/carros'
import { tokenPortal } from '@/utils/portal/acesso'
import { avisarCancelamento, avisarCobranca, avisarContratacao } from './avisos'
import { hojePosVenda, idPosVendaValido, nomeServico, pagoPosVenda, type ContratoPosVenda } from './modelo'
import { PACOTES, rotuloModalidade, statusMensalidade, termosPacote, valorDoPacote, type Modalidade, type PacoteId } from './pacotes'
import { contratosPosVenda, travaVenda, veiculosPosVenda, type ClientePosVenda } from './repositorio'
import { servicosInclusos } from './modelo'
import { vendaPosVenda } from './vinculo'

const urlBase = () => (process.env.NEXT_PUBLIC_SITE_URL || URL_SITE).replace(/\/$/, '')
const urlRetorno = (id: string) => `${urlBase()}/area-do-cliente/pos-venda?contrato=${id}`
const centavos = (valor: unknown) => Math.round(Number(valor) * 100)

/** Libera o contrato e as reservas do veículo. Usado ao cancelar, ao desistir do pagamento e quando o MP encerra a assinatura. */
async function liberarContrato(id: string) {
  const ref = contratosPosVenda().doc(id)
  let anterior: ContratoPosVenda | null = null
  await adminDb.runTransaction(async (tx) => {
    const contrato = (await tx.get(ref)).data() as ContratoPosVenda | undefined
    if (!contrato || contrato.situacao === 'cancelado') return
    const trava = travaVenda(contrato.veiculoId, contrato.vinculo)
    const reservas = ((await tx.get(trava)).get('reservas') ?? {}) as Record<string, string>
    for (const servico of servicosInclusos(contrato.servico)) if (reservas[servico] === id) delete reservas[servico]
    tx.set(trava, { reservas })
    tx.update(ref, { situacao: 'cancelado', canceladoEm: new Date().toISOString() })
    anterior = contrato
  })
  const antes = anterior as ContratoPosVenda | null
  if (antes?.situacao === 'ativo') await avisarCancelamento(id, antes)
}

async function cancelarPendentes(documento: string, veiculoId: string, servico: ContratoPosVenda['servico']) {
  const pedidos = await contratosPosVenda().where('documento', '==', documento).get()
  for (const doc of pedidos.docs) {
    const c = doc.data() as ContratoPosVenda
    if (c.veiculoId !== veiculoId || c.servico !== servico || c.situacao !== 'ativando' || !c.mp) continue
    if (c.mp.preapprovalId) await cancelarAssinaturaMP(c.mp.preapprovalId).catch(() => {})
    await liberarContrato(doc.id)
  }
}

/** Cria o contrato aguardando pagamento e devolve o link do checkout do Mercado Pago. */
export async function contratarPacote(cliente: ClientePosVenda, veiculoId: string, pacote: PacoteId, modalidade: Modalidade, autorizaRastreamento: boolean) {
  if (!mercadoPagoHabilitado()) return { erro: 'O pagamento online ainda não está disponível. Fale com a equipe Liberty.' }
  const valor = valorDoPacote(pacote, modalidade)
  const { servico, nome } = PACOTES[pacote]
  if (!valor) return { erro: 'Esta forma de pagamento não existe para o pacote.' }
  if (servico === 'rastreamento' && autorizaRastreamento !== true) return { erro: 'Autorize o monitoramento do veículo para contratar o rastreamento.' }

  await cancelarPendentes(cliente.documento, veiculoId, servico)

  const ref = contratosPosVenda().doc()
  const reservado = await adminDb.runTransaction(async (tx) => {
    const venda = vendaPosVenda((await tx.get(veiculosPosVenda().doc(veiculoId))).data())
    if (venda?.documento !== cliente.documento) return 'Veículo indisponível para esta conta.'
    const trava = travaVenda(veiculoId, venda.vinculo)
    const reservas = ((await tx.get(trava)).get('reservas') ?? {}) as Record<string, string>
    if (reservas[servico]) return 'Este serviço já está contratado ou em andamento para o veículo.'
    const propostaId = tokenPortal()
    const agora = new Date().toISOString()
    const novo: ContratoPosVenda = {
      documento: cliente.documento, veiculoId, vinculo: venda.vinculo, servico, situacao: 'ativando', criadoEm: agora,
      proposta: { id: propostaId, valorCentavos: valor, vencimento: hojePosVenda(), termos: termosPacote(pacote, modalidade), honorarios20: false, rastreador: null, periodicidade: 'mensal' },
      aceite: { propostaId, em: agora, rastreamento: servico === 'rastreamento' },
      mp: { modalidade, valorCentavos: valor },
    }
    tx.create(ref, novo)
    tx.set(trava, { reservas: { ...reservas, [servico]: ref.id } })
    return null
  })
  if (reservado) return { erro: reservado }

  try {
    const email = cliente.cadastro.email
    const titulo = `${nome}${modalidade === 'avista' ? '' : ' (mensal)'}`
    if (modalidade === 'avista') {
      const pref = await criarPreferenciaMP({ referencia: ref.id, titulo, valor: valor / 100, email, urlRetorno: urlRetorno(ref.id), urlNotificacao: `${urlBase()}/api/mercadopago/webhook` })
      await ref.update({ 'mp.preferenceId': pref.id, 'mp.initPoint': pref.init_point })
      return { url: pref.init_point }
    }
    const assinatura = await criarAssinaturaMP({ referencia: ref.id, motivo: titulo, valor: valor / 100, email, urlRetorno: urlRetorno(ref.id) })
    if (!assinatura.init_point) throw new Error('Sem link de pagamento.')
    await ref.update({ 'mp.preapprovalId': assinatura.id, 'mp.initPoint': assinatura.init_point })
    return { url: assinatura.init_point }
  } catch {
    await liberarContrato(ref.id)
    return { erro: 'Não foi possível abrir o pagamento agora. Tente novamente em instantes.' }
  }
}

async function ativar(id: string, contrato: ContratoPosVenda) {
  const ativado = await adminDb.runTransaction(async (tx) => {
    const ref = contratosPosVenda().doc(id)
    const atual = (await tx.get(ref)).data() as ContratoPosVenda | undefined
    if (atual?.situacao !== 'ativando' || !atual.mp) return false
    tx.update(ref, { situacao: 'ativo', ativadoEm: new Date().toISOString() })
    return true
  })
  if (ativado) await avisarContratacao(id, contrato)
}

async function gravarMensalidade(id: string, contrato: ContratoPosVenda, m: { id: string; valor: number; status: string; data: string; dataPagamento?: string }) {
  if (!idPosVendaValido(m.id) || !Number.isFinite(m.valor) || !/^\d{4}-\d{2}-\d{2}$/.test(m.data)) return
  const mensalidade = contratosPosVenda().doc(id).collection('mensalidades').doc(m.id)
  const anterior = (await mensalidade.get()).get('status') as string | undefined
  const transacao = adminDb.collection('transacoes').doc(`pos_venda_mp_${m.id}`)
  const agora = new Date().toISOString()
  const batch = adminDb.batch()
  batch.set(mensalidade, { vencimento: m.data, valor: m.valor, status: m.status, url: null, atualizadoEm: agora })
  if (pagoPosVenda(m.status)) {
    batch.set(transacao, {
      tipo: 'receita', categoria: 'Serviços de Pós-venda', descricao: `${contrato.mp?.modalidade === 'avista' ? 'Pagamento' : 'Mensalidade'} · ${nomeServico(contrato.servico)}`,
      valor: m.valor, data: m.dataPagamento || m.data, status: 'concluido', origemPosVendaId: id, created_by: null, created_at: agora, updated_at: agora,
    }, { merge: true })
  } else if (['DELETED', 'REFUNDED'].includes(m.status)) batch.delete(transacao)
  await batch.commit()
  if (anterior !== m.status) await avisarCobranca(id, contrato, { id: m.id, vencimento: m.data, valor: m.valor, status: m.status, dataPagamento: m.dataPagamento })
}

const dia = (iso?: string | null) => (iso ? new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date(iso)) : hojePosVenda())

async function aplicarPagamento(id: string, contrato: ContratoPosVenda, p: PagamentoMP) {
  if (!contrato.mp || p.currency_id !== 'BRL' || centavos(p.transaction_amount) !== contrato.mp.valorCentavos) return
  const status = statusMensalidade(p.status)
  await gravarMensalidade(id, contrato, { id: `mp_${p.id}`, valor: Number(p.transaction_amount), status, data: dia(p.date_created), dataPagamento: dia(p.date_approved) })
  if (pagoPosVenda(status) && contrato.mp.modalidade === 'avista') await ativar(id, contrato)
  if (status === 'REFUNDED' && contrato.situacao === 'ativo') await liberarContrato(id)
}

async function aplicarAssinatura(id: string, contrato: ContratoPosVenda, a: { id: string; status: string; external_reference?: string; auto_recurring?: { transaction_amount?: number } }) {
  if (!contrato.mp || contrato.mp.preapprovalId !== a.id || a.external_reference !== id) return
  if (a.status === 'authorized' && centavos(a.auto_recurring?.transaction_amount) === contrato.mp.valorCentavos) await ativar(id, contrato)
  else if (a.status === 'cancelled') await liberarContrato(id)
}

async function contratoPorId(id: string | undefined) {
  if (!id || !idPosVendaValido(id)) return null
  const contrato = (await contratosPosVenda().doc(id).get()).data() as ContratoPosVenda | undefined
  return contrato?.mp ? { id, contrato } : null
}

/** Webhook `payment`: pagamento à vista ou cobrança de assinatura com referência do contrato. */
export async function tratarPagamentoMP(paymentId: string) {
  const p = await buscarPagamentoMP(paymentId)
  if (p.external_reference?.startsWith('inv_')) return tratarPagamentoInvestimento(p)
  const alvo = await contratoPorId(p.external_reference)
  if (alvo) await aplicarPagamento(alvo.id, alvo.contrato, p)
}

/** Webhook `subscription_preapproval`: autorização, pausa ou cancelamento da assinatura. */
export async function tratarAssinaturaMP(preapprovalId: string) {
  const a = await buscarAssinaturaMP(preapprovalId)
  const alvo = await contratoPorId(a.external_reference)
  if (alvo) await aplicarAssinatura(alvo.id, alvo.contrato, a)
}

/** Webhook `subscription_authorized_payment`: cada mensalidade da assinatura. */
export async function tratarCobrancaAssinaturaMP(cobrancaId: string) {
  const c = await buscarCobrancaAssinaturaMP(cobrancaId)
  if (!c.preapproval_id) return
  const snap = await contratosPosVenda().where('mp.preapprovalId', '==', c.preapproval_id).limit(1).get()
  const doc = snap.docs[0]
  if (!doc) return
  const contrato = doc.data() as ContratoPosVenda
  if (!contrato.mp || centavos(c.transaction_amount) !== contrato.mp.valorCentavos) return
  await gravarMensalidade(doc.id, contrato, {
    id: `ap_${c.id}`, valor: Number(c.transaction_amount), status: statusMensalidade(c.payment?.status ?? c.status),
    data: dia(c.debit_date ?? c.date_created), dataPagamento: c.payment?.status === 'approved' ? dia(c.debit_date ?? c.date_created) : undefined,
  })
}

/** Confere no Mercado Pago o estado do contrato. Usado na volta do checkout e pelo botão "Conferir pagamento". */
export async function sincronizarContratoMP(id: string, documento?: string) {
  const alvo = await contratoPorId(id)
  if (!alvo || (documento && alvo.contrato.documento !== documento)) return { erro: 'Contrato indisponível.' }
  const { contrato } = alvo
  if (contrato.situacao === 'cancelado') return { sucesso: true }
  if (contrato.mp?.preapprovalId) await aplicarAssinatura(id, contrato, await buscarAssinaturaMP(contrato.mp.preapprovalId))
  for (const p of await pagamentosPorReferenciaMP(id)) await aplicarPagamento(id, (await contratoPorId(id))?.contrato ?? contrato, p)
  return { sucesso: true }
}

/** Cancelamento pelo cliente (ou pela equipe): encerra a assinatura no Mercado Pago e libera o veículo. */
export async function cancelarContratoMP(id: string, documento?: string) {
  const alvo = await contratoPorId(id)
  if (!alvo || (documento && alvo.contrato.documento !== documento)) return { erro: 'Contrato indisponível.' }
  try {
    if (alvo.contrato.mp?.preapprovalId && alvo.contrato.situacao !== 'cancelado') await cancelarAssinaturaMP(alvo.contrato.mp.preapprovalId)
    await liberarContrato(id)
    return { sucesso: true }
  } catch {
    return { erro: 'O cancelamento está em conferência. Tente novamente ou fale com a Liberty.' }
  }
}

export const contratoEhMP = async (id: string) => !!(await contratoPorId(id))
export { rotuloModalidade }
