import 'server-only'
import { enfileirarNotificacao } from '@/utils/notificacoes/fila'
import { dataBr, dataRecente, moedaBr } from '@/utils/notificacoes/modelo'
import { PERIODICIDADES } from './catalogo-modelo'
import { ANDAMENTOS_POS_VENDA, hojePosVenda, nomeServico, pagoPosVenda, type ContratoPosVenda } from './modelo'

const base = (contrato: Pick<ContratoPosVenda, 'documento'>) => ({ documento: contrato.documento, modulo: 'posVenda' as const })
const botao = { texto: 'Abrir a Área do Cliente', caminho: '/area-do-cliente/pos-venda' }

export const avisarContratacao = (id: string, contrato: ContratoPosVenda) => {
  const p = contrato.proposta
  const valor = p ? ` O valor é ${moedaBr(p.valorCentavos / 100)} ${PERIODICIDADES[p.periodicidade ?? 'mensal'].por}, com o primeiro vencimento em ${dataBr(p.vencimento)}.` : ''
  return enfileirarNotificacao(`pv-ativo-${id}`, {
    ...base(contrato), assunto: 'Serviço contratado | Liberty Car', titulo: 'Serviço contratado',
    paragrafos: [`Seu serviço “${nomeServico(contrato.servico)}” foi ativado.${valor}`, 'Você acompanha cobranças, pagamentos e atualizações na sua Área do Cliente.'],
    botao,
  })
}

type Pagamento = { id: string; vencimento: string; valor: number; status: string; dataPagamento?: string }

/** Pagamento confirmado e inadimplência, a partir do status da cobrança. Ignora fatos antigos. */
export async function avisarCobranca(contratoId: string, contrato: ContratoPosVenda, pagamento: Pagamento) {
  const hoje = hojePosVenda()
  const servico = nomeServico(contrato.servico)
  if (pagoPosVenda(pagamento.status) && dataRecente(pagamento.dataPagamento ?? hoje, hoje)) {
    await enfileirarNotificacao(`pv-pago-${pagamento.id}`, {
      ...base(contrato), assunto: 'Pagamento confirmado | Liberty Car', titulo: 'Pagamento confirmado',
      paragrafos: [`Recebemos o pagamento de ${moedaBr(pagamento.valor)} do serviço “${servico}”. Obrigado!`], botao,
    })
  } else if (pagamento.status === 'OVERDUE' && dataRecente(pagamento.vencimento, hoje, 15)) {
    await enfileirarNotificacao(`pv-atraso-${pagamento.id}`, {
      ...base(contrato), assunto: 'Pagamento em atraso | Liberty Car', titulo: 'Pagamento em atraso',
      paragrafos: [
        `A cobrança de ${moedaBr(pagamento.valor)} do serviço “${servico}”, com vencimento em ${dataBr(pagamento.vencimento)}, está em aberto.`,
        'Para evitar a interrupção do serviço, regularize pelo link da cobrança na sua Área do Cliente. Se já pagou, desconsidere este aviso.',
      ], botao,
    })
  }
  void contratoId
}

export function avisarVencimento(contrato: ContratoPosVenda, pagamento: Pagamento, dias: number) {
  const renovacao = contrato.proposta?.periodicidade && contrato.proposta.periodicidade !== 'mensal'
  const quando = dias <= 0 ? 'vence hoje' : `vence em ${dias} dia${dias === 1 ? '' : 's'}`
  return enfileirarNotificacao(`pv-venc-${pagamento.id}-${dias}`, {
    ...base(contrato), assunto: `${renovacao ? 'Renovação' : 'Cobrança'} ${quando} | Liberty Car`,
    titulo: renovacao ? 'Renovação do seu serviço' : 'Cobrança a vencer',
    paragrafos: [
      `${renovacao ? 'A renovação' : 'A cobrança'} do serviço “${nomeServico(contrato.servico)}” ${quando}: ${moedaBr(pagamento.valor)}, em ${dataBr(pagamento.vencimento)}.`,
      'Você paga pelo Pix, no link da cobrança disponível na sua Área do Cliente.',
    ], botao,
  })
}

export const avisarCancelamento = (id: string, contrato: ContratoPosVenda) =>
  enfileirarNotificacao(`pv-cancelado-${id}`, {
    ...base(contrato), assunto: 'Serviço cancelado | Liberty Car', titulo: 'Serviço cancelado',
    paragrafos: [
      `O serviço “${nomeServico(contrato.servico)}” foi cancelado e não haverá novas cobranças.`,
      'As cobranças já emitidas continuam disponíveis para consulta. Se quiser contratar de novo, é só solicitar pela Área do Cliente.',
    ], botao,
  })

/** Movimentações jurídicas e atualizações de negociação publicadas pela equipe. */
export function avisarAndamento(eventoId: string, contrato: ContratoPosVenda, tipo: string) {
  const nome = ANDAMENTOS_POS_VENDA.find((a) => a.id === tipo)?.nome ?? 'Atualização'
  return enfileirarNotificacao(`pv-andamento-${eventoId}`, {
    ...base(contrato), assunto: `${nome} | Liberty Car`, titulo: nome,
    paragrafos: [`Há uma nova atualização no seu serviço “${nomeServico(contrato.servico)}”: ${nome.toLowerCase()}.`, 'Acesse a Área do Cliente para ver os detalhes.'],
    botao,
  })
}

/** Pacote Segurança: nova movimentação jurídica publicada pela equipe. */
export const avisarMovimentacaoJuridica = (movimentacaoId: string, contrato: ContratoPosVenda) =>
  enfileirarNotificacao(`pv-mov-${movimentacaoId}`, {
    ...base(contrato), assunto: 'Nova movimentação no seu veículo | Liberty Car', titulo: 'Nova movimentação',
    paragrafos: ['Foi identificada uma nova movimentação relacionada ao seu veículo. Acesse sua área do cliente para consultar os detalhes.'],
    botao,
  })

/** Pacote Quitação: nova proposta de quitação registrada. */
export const avisarNovaCondicaoQuitacao = (negociacaoId: string, contrato: ContratoPosVenda) =>
  enfileirarNotificacao(`pv-quit-${negociacaoId}`, {
    ...base(contrato), assunto: 'Nova condição de quitação | Liberty Car', titulo: 'Nova condição de quitação',
    paragrafos: ['A Liberty Car conseguiu uma nova condição de quitação para o seu veículo. Confira a atualização.'],
    botao,
  })
