// Documentos do veículo vendido que o comprador vê na Área do Cliente (contrato de venda e CRLV).
// Ficam em `veiculo_docs_cliente/{veiculoId}_{tipo}`; o cliente só acessa pelo CPF do comprador cadastrado no veículo.

export const TIPOS_DOC_CLIENTE = [
  { id: 'contrato-venda', label: 'Contrato de venda' },
  { id: 'crlv', label: 'CRLV (documento do veículo)' },
] as const

export type TipoDocCliente = (typeof TIPOS_DOC_CLIENTE)[number]['id']

export const tipoDocClienteValido = (valor: unknown): valor is TipoDocCliente =>
  TIPOS_DOC_CLIENTE.some(({ id }) => id === valor)

/** Extensões aceitas → content-type. */
export const DOC_CLIENTE_EXTENSOES: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

/** Abaixo do limite de ~4,5MB da Vercel, já que o arquivo passa pela server action. */
export const DOC_CLIENTE_TAMANHO_MAX = 4 * 1024 * 1024

export const idDocCliente = (veiculoId: string, tipo: TipoDocCliente) => `${veiculoId}_${tipo}`

export type DocClienteResumo = { tipo: TipoDocCliente; nome: string; enviadoEm: string }

/** Prazo para quitar: parcelas da venda que ainda estão pendentes no Financeiro. */
export type PrazoQuitacao = { restantes: number; ate: string } | { quitado: true } | null

type Parcela = { data: string; status: string }

/** `null` quando a venda não foi parcelada (à vista ou lançada à mão): não há prazo a mostrar. */
export function prazoDasParcelas(parcelas: readonly Parcela[]): PrazoQuitacao {
  if (!parcelas.length) return null
  const abertas = parcelas.filter(({ status }) => status !== 'concluido' && status !== 'cancelado')
  if (!abertas.length) return { quitado: true }
  return { restantes: abertas.length, ate: abertas.map(({ data }) => data).sort().at(-1)! }
}
