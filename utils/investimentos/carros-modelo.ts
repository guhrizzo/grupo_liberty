/** Investimento em carros: o investidor aporta em um carro à venda e resgata em 30 dias ou no ato da venda. */
export type Resgate = 'd30' | 'venda'
export type Rodada = 'primeira' | 'demais'
export type SituacaoCarro = 'captando' | 'fechado' | 'vendido'
export type SituacaoAporte = 'aguardando_pagamento' | 'ativo' | 'pago' | 'cancelado'

/** Percentuais em pontos-base (1000 = 10%), por rodada do investidor e forma de resgate. */
export type TaxasCarro = Record<Rodada, Record<Resgate, number>>

export const TAXAS_PADRAO: TaxasCarro = { primeira: { d30: 1000, venda: 1000 }, demais: { d30: 800, venda: 800 } }
export const PRAZO_RESGATE_DIAS = 30
export const MEDIA_VENDA_DIAS = 20
/** Faixa aceita para o prazo estimado de retorno informado no cadastro do carro. */
export const PRAZO_ESTIMADO_MIN = 1
export const PRAZO_ESTIMADO_MAX = 365
export const prazoEstimadoValido = (dias: number) => Number.isInteger(dias) && dias >= PRAZO_ESTIMADO_MIN && dias <= PRAZO_ESTIMADO_MAX
export const prazoDoCarro = (c: { prazoEstimadoDias?: number }) => c.prazoEstimadoDias ?? MEDIA_VENDA_DIAS
export const descricaoResgate = (resgate: 'd30' | 'venda', prazoDias: number) =>
  resgate === 'd30' ? RESGATES.d30.descricao : `Você recebe quando o carro for vendido (estimativa de ${prazoDias} dias).`
/** Tempo em que o valor de um aporte não pago fica reservado na meta do carro. */
export const RESERVA_MINUTOS = 120

/** Link do anúncio: leva ao login/cadastro e, depois, direto ao carro. */
export const linkDoCarro = (base: string, id: string) => `${base.replace(/\/$/, '')}/area-do-cliente/entrar?destino=investimentos&carro=${encodeURIComponent(id)}`

/** Investidor só vê o primeiro e o último caractere da placa (ABC1D23 → A•••••3). */
export function mascararPlaca(placa?: string) {
  const limpa = (placa ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase()
  if (limpa.length < 3) return null
  return `${limpa[0]}${'•'.repeat(limpa.length - 2)}${limpa[limpa.length - 1]}`
}

export const RESGATES: Record<Resgate, { rotulo: string; descricao: string }> = {
  d30: { rotulo: 'Resgate em 30 dias', descricao: 'Você recebe 30 dias depois da confirmação do pagamento.' },
  venda: { rotulo: 'Resgate no ato da venda', descricao: `Você recebe quando o carro for vendido (em média ${MEDIA_VENDA_DIAS} dias).` },
}

export interface CarroInvestimento {
  nome: string
  placa?: string
  /** Foto de capa (a primeira de `fotos`). */
  foto: string | null
  fotos?: string[]
  /** Estimativa, em dias, do retorno (venda do carro) informada pela equipe. */
  prazoEstimadoDias?: number
  metaCentavos: number
  minimoCentavos: number
  captadoCentavos: number
  reservadoCentavos: number
  taxas: TaxasCarro
  situacao: SituacaoCarro
  criadoEm: string
  vendidoEm?: string
}

export interface AporteCarro {
  documento: string
  nomeCliente: string
  carroId: string
  carroNome: string
  valorCentavos: number
  resgate: Resgate
  situacao: SituacaoAporte
  criadoEm: string
  rodada?: Rodada
  taxaBp?: number
  retornoCentavos?: number
  ativadoEm?: string
  /** Data prevista do resgate em 30 dias (YYYY-MM-DD). */
  resgateEm?: string
  pagoEm?: string
  mp?: { preferenceId?: string; initPoint?: string; paymentId?: string }
  /** Pagamento aprovado depois de o aporte ser cancelado/expirar: a equipe precisa devolver o valor. */
  reembolsoPendente?: boolean
}

/** "10" ou "8,5" → 1000 / 850. Aceita de 0,01% a 100%. */
export function percentualParaBp(texto: string): number | null {
  if (!/^\d{1,3}(?:[.,]\d{1,2})?$/.test(texto.trim())) return null
  const bp = Math.round(Number(texto.trim().replace(',', '.')) * 100)
  return bp >= 1 && bp <= 10000 ? bp : null
}

export const formatarPercentual = (bp: number) =>
  `${(bp / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`

export const taxaAplicavel = (taxas: TaxasCarro, rodada: Rodada, resgate: Resgate) => taxas[rodada][resgate]

/** Valor devolvido ao investidor: aporte + rendimento (arredondado para baixo, em centavos). */
export const retornoDoAporte = (valorCentavos: number, taxaBp: number) =>
  valorCentavos + Math.floor((valorCentavos * taxaBp) / 10000)

export const faltaCaptar = (c: Pick<CarroInvestimento, 'metaCentavos' | 'captadoCentavos' | 'reservadoCentavos'>) =>
  Math.max(0, c.metaCentavos - c.captadoCentavos - c.reservadoCentavos)

/** Aporte aceito: inteiro, ao menos o mínimo e dentro do que falta. Quando falta menos que o mínimo, só o saldo restante. */
export function aporteDentroDoLimite(carro: Pick<CarroInvestimento, 'metaCentavos' | 'captadoCentavos' | 'reservadoCentavos' | 'minimoCentavos'>, valor: number) {
  if (!Number.isSafeInteger(valor) || valor <= 0) return false
  const falta = faltaCaptar(carro)
  return valor <= falta && (valor >= carro.minimoCentavos || valor === falta)
}

export function somarDias(dataIso: string, dias: number) {
  const data = new Date(dataIso)
  data.setUTCDate(data.getUTCDate() + dias)
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(data)
}

export const reservaExpirada = (criadoEm: string, agora = Date.now()) => agora - new Date(criadoEm).getTime() > RESERVA_MINUTOS * 60_000

export const SITUACOES_APORTE: Record<SituacaoAporte, string> = {
  aguardando_pagamento: 'Aguardando pagamento', ativo: 'Em andamento', pago: 'Resgatado', cancelado: 'Cancelado',
}
