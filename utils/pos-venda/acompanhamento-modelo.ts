/** Regras puras do acompanhamento dos pacotes Segurança e Quitação (sem acesso a banco). */

export const RISCOS = {
  baixo: { rotulo: 'Baixo', texto: 'Nenhuma ocorrência relevante identificada nas consultas realizadas.' },
  medio: { rotulo: 'Médio', texto: 'Há movimentações ou situações que exigem atenção e acompanhamento.' },
  alto: { rotulo: 'Alto', texto: 'Há situações críticas, como mandado de busca e apreensão ou restrições judiciais relevantes.' },
} as const
export type Risco = keyof typeof RISCOS
export const riscoValido = (v: unknown): v is Risco => typeof v === 'string' && Object.hasOwn(RISCOS, v)

export const SITUACOES_MOVIMENTACAO = { informativo: 'Informativo', atencao: 'Atenção', critico: 'Crítico' } as const
export type SituacaoMovimentacao = keyof typeof SITUACOES_MOVIMENTACAO
export const situacaoMovimentacaoValida = (v: unknown): v is SituacaoMovimentacao =>
  typeof v === 'string' && Object.hasOwn(SITUACOES_MOVIMENTACAO, v)

/** Tipos de movimentação do monitoramento jurídico. Os quatro primeiros já existiam no pós-venda. */
export const TIPOS_MOVIMENTACAO = [
  { id: 'processo', nome: 'Movimentação processual' },
  { id: 'restricao', nome: 'Restrição judicial (RENAJUD)' },
  { id: 'busca_apreensao', nome: 'Busca e apreensão' },
  { id: 'encaminhamento', nome: 'Encaminhamento ao advogado' },
  { id: 'consulta', nome: 'Consulta processual realizada' },
  { id: 'nova_acao', nome: 'Nova ação judicial identificada' },
  { id: 'defesa', nome: 'Defesa judicial iniciada' },
  { id: 'peticao', nome: 'Petição protocolada' },
  { id: 'audiencia', nome: 'Audiência ou decisão judicial' },
  { id: 'baixa', nome: 'Restrição baixada ou processo encerrado' },
] as const

export const AVALIACOES_QUITACAO = {
  bom: { rotulo: 'Ótimo para quitação', texto: 'A equipe considera a proposta atual vantajosa, pelo histórico e pelas condições disponíveis.' },
  ainda_nao: { rotulo: 'Ainda não tão bom', texto: 'A negociação está evoluindo, mas vale continuar buscando condições melhores.' },
  aguardar: { rotulo: 'Recomendável aguardar', texto: 'A proposta atual não é considerada interessante diante dos parâmetros definidos.' },
} as const
export type AvaliacaoQuitacao = keyof typeof AVALIACOES_QUITACAO
export const avaliacaoValida = (v: unknown): v is AvaliacaoQuitacao => typeof v === 'string' && Object.hasOwn(AVALIACOES_QUITACAO, v)

export const ANEXO_TAMANHO_MAX = 10 * 1024 * 1024
export const ANEXO_EXTENSOES: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
}

export type AnexoAcompanhamento = { path: string; nome: string; tamanho: number; contentType: string }

export type Monitoramento = {
  risco: Risco
  justificativa: string
  situacao: string
  ultimaConsulta: string
  proximaVerificacao: string
  atualizadoEm: string
  atualizadoPor: string
}

export type PainelQuitacao = {
  valorInicialCentavos: number | null
  instituicao: string
  avaliacao: { nivel: AvaliacaoQuitacao; justificativa: string; observacao: string; atualizadoEm: string; atualizadoPor: string } | null
  projecao: { minCentavos: number; maxCentavos: number; periodo: string; comentario: string; atualizadoEm: string; atualizadoPor: string } | null
}

export type Negociacao = {
  id: string
  data: string
  valorCentavos: number
  instituicao: string
  validade: string
  responsavel: string
  observacoes: string
  anexo: AnexoAcompanhamento | null
  registradoEm: string
}

export const dataIsoValida = (v: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const d = new Date(`${v}T12:00:00Z`)
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v
}

/** `datetime-local` (AAAA-MM-DDTHH:mm) → ISO. Vazio vira o instante atual; inválido vira null. */
export function dataHoraIso(v: string, agora = new Date()): string | null {
  if (!v) return agora.toISOString()
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null
  const d = new Date(`${v}:00-03:00`)
  return Number.isFinite(d.getTime()) ? d.toISOString() : null
}

/** A "melhor proposta" é a de menor valor; em empate, a mais recente. */
export function melhorProposta(negociacoes: readonly Negociacao[]) {
  return [...negociacoes].sort((a, b) => a.valorCentavos - b.valorCentavos || b.data.localeCompare(a.data))[0] ?? null
}

export const ultimaProposta = (negociacoes: readonly Negociacao[]) =>
  [...negociacoes].sort((a, b) => b.data.localeCompare(a.data) || b.registradoEm.localeCompare(a.registradoEm))[0] ?? null

export function economiaCentavos(inicial: number | null, melhor: number | null) {
  return inicial !== null && melhor !== null && inicial > melhor ? inicial - melhor : 0
}

export const propostaVencida = (validade: string, hoje: string) => !!validade && validade < hoje

/** Valor inicial de referência: o informado pela equipe ou, sem ele, a proposta mais antiga. */
export function valorReferencia(painel: PainelQuitacao | null, negociacoes: readonly Negociacao[]) {
  if (painel?.valorInicialCentavos) return painel.valorInicialCentavos
  const antiga = [...negociacoes].sort((a, b) => a.data.localeCompare(b.data))[0]
  return antiga?.valorCentavos ?? null
}

/** Série cronológica para o gráfico: mantém todas as propostas, inclusive as vencidas. */
export const serieEvolucao = (negociacoes: readonly Negociacao[]) =>
  [...negociacoes].sort((a, b) => a.data.localeCompare(b.data) || a.registradoEm.localeCompare(b.registradoEm))
    .map(({ id, data, valorCentavos }) => ({ id, data, valorCentavos }))

export function validarAnexo(nome: string, tamanho: number): { ext: string; contentType: string } | null {
  const ext = nome.split('.').at(-1)?.toLowerCase() ?? ''
  if (!Object.hasOwn(ANEXO_EXTENSOES, ext) || tamanho <= 0 || tamanho > ANEXO_TAMANHO_MAX) return null
  return { ext, contentType: ANEXO_EXTENSOES[ext] }
}

export const nomeAnexoSeguro = (nome: string) =>
  nome.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80) || 'documento'

/** ISO → valor de `datetime-local` no horário de Brasília. */
export const paraDataHoraLocal = (iso: string) => {
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return ''
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(d).replace(' ', 'T')
}

export const valorEmReais = (centavos: number | null | undefined) => (centavos ? (centavos / 100).toFixed(2).replace('.', ',') : '')
