import type { ServicoIndividual } from './modelo'

export type PacoteId = 'seguranca' | 'quitacao' | 'rastreamento'
export type Modalidade = 'mensal' | 'avista'

/** Preços e formas de pagamento dos pacotes. Ficam só aqui: o valor cobrado nunca vem do navegador. */
export const PACOTES: Record<PacoteId, { servico: ServicoIndividual; nome: string; modalidades: Partial<Record<Modalidade, number>> }> = {
  seguranca: { servico: 'juridico', nome: 'Pacote Segurança', modalidades: { mensal: 9_900 } },
  quitacao: { servico: 'quitacao', nome: 'Pacote Quitação', modalidades: { avista: 89_700, mensal: 8_700 } },
  rastreamento: { servico: 'rastreamento', nome: 'Pacote Rastreamento', modalidades: { mensal: 4_790 } },
}

export const pacoteValido = (id: unknown): id is PacoteId => typeof id === 'string' && Object.hasOwn(PACOTES, id)
export const modalidadeValida = (m: unknown): m is Modalidade => m === 'mensal' || m === 'avista'

export const valorDoPacote = (id: PacoteId, modalidade: Modalidade) => PACOTES[id].modalidades[modalidade] ?? null

export const rotuloModalidade = (modalidade: Modalidade) => (modalidade === 'avista' ? 'à vista' : 'por mês')

export const termosPacote = (id: PacoteId, modalidade: Modalidade) =>
  `Contratação do ${PACOTES[id].nome} pelo Mercado Pago, ${modalidade === 'avista' ? 'com pagamento único' : 'com cobrança mensal recorrente'}. ` +
  'Os serviços incluídos são os descritos na página do pacote. A assinatura pode ser cancelada pela Área do Cliente.'

/** Status do Mercado Pago → status usados nas mensalidades do pós-venda (os mesmos do Asaas). */
export function statusMensalidade(statusMP: string | undefined) {
  switch (statusMP) {
    case 'approved': case 'processed': return 'RECEIVED'
    case 'refunded': case 'charged_back': return 'REFUNDED'
    case 'cancelled': return 'DELETED'
    case 'rejected': case 'recycling': return 'OVERDUE'
    default: return 'PENDING'
  }
}
