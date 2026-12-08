import 'server-only'

const BASE = 'https://api.mercadopago.com'

export const mercadoPagoHabilitado = () => !!process.env.MERCADOPAGO_ACCESS_TOKEN && !!process.env.MERCADOPAGO_WEBHOOK_SECRET

export class MercadoPagoError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function chamar<T>(caminho: string, opcoes: { metodo?: string; corpo?: unknown; chaveIdempotencia?: string } = {}): Promise<T> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN
  if (!token) throw new MercadoPagoError(500, 'Mercado Pago não configurado.')
  const resposta = await fetch(`${BASE}${caminho}`, {
    method: opcoes.metodo ?? (opcoes.corpo ? 'POST' : 'GET'),
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(opcoes.chaveIdempotencia ? { 'X-Idempotency-Key': opcoes.chaveIdempotencia } : {}),
    },
    body: opcoes.corpo ? JSON.stringify(opcoes.corpo) : undefined,
    cache: 'no-store',
  })
  if (!resposta.ok) throw new MercadoPagoError(resposta.status, `Mercado Pago respondeu ${resposta.status}.`)
  return (await resposta.json()) as T
}

export interface AssinaturaMP {
  id: string
  status: 'pending' | 'authorized' | 'paused' | 'cancelled' | string
  external_reference?: string
  init_point?: string
  payer_email?: string
  auto_recurring?: { transaction_amount?: number; frequency?: number; frequency_type?: string; currency_id?: string }
}

export interface PagamentoMP {
  id: number | string
  status: string
  status_detail?: string
  external_reference?: string
  transaction_amount?: number
  currency_id?: string
  date_approved?: string | null
  date_created?: string
  metadata?: Record<string, unknown>
}

export interface CobrancaAssinaturaMP {
  id: number | string
  preapproval_id?: string
  status?: string
  transaction_amount?: number
  debit_date?: string
  date_created?: string
  payment?: { id?: number | string; status?: string }
}

export interface PreferenciaMP {
  id: string
  init_point: string
}

export const criarAssinaturaMP = (dados: {
  referencia: string; motivo: string; valor: number; email: string; urlRetorno: string
}) => chamar<AssinaturaMP>('/preapproval', {
  chaveIdempotencia: `assinatura-${dados.referencia}`,
  corpo: {
    reason: dados.motivo,
    external_reference: dados.referencia,
    payer_email: dados.email,
    back_url: dados.urlRetorno,
    status: 'pending',
    auto_recurring: { frequency: 1, frequency_type: 'months', transaction_amount: dados.valor, currency_id: 'BRL' },
  },
})

export const criarPreferenciaMP = (dados: {
  referencia: string; titulo: string; valor: number; email: string; urlRetorno: string; urlNotificacao: string
}) => chamar<PreferenciaMP>('/checkout/preferences', {
  chaveIdempotencia: `preferencia-${dados.referencia}`,
  corpo: {
    items: [{ id: dados.referencia, title: dados.titulo, quantity: 1, unit_price: dados.valor, currency_id: 'BRL' }],
    external_reference: dados.referencia,
    payer: { email: dados.email },
    back_urls: { success: dados.urlRetorno, pending: dados.urlRetorno, failure: dados.urlRetorno },
    ...(dados.urlRetorno.startsWith('https://') ? { auto_return: 'approved' } : {}),
    notification_url: dados.urlNotificacao,
    statement_descriptor: 'LIBERTY CAR',
  },
})

export const buscarAssinaturaMP = (id: string) => chamar<AssinaturaMP>(`/preapproval/${encodeURIComponent(id)}`)
export const cancelarAssinaturaMP = (id: string) =>
  chamar<AssinaturaMP>(`/preapproval/${encodeURIComponent(id)}`, { metodo: 'PUT', corpo: { status: 'cancelled' } })
export const buscarPagamentoMP = (id: string) => chamar<PagamentoMP>(`/v1/payments/${encodeURIComponent(id)}`)
export const buscarCobrancaAssinaturaMP = (id: string) => chamar<CobrancaAssinaturaMP>(`/authorized_payments/${encodeURIComponent(id)}`)
export const pagamentosPorReferenciaMP = async (referencia: string) =>
  (await chamar<{ results: PagamentoMP[] }>(`/v1/payments/search?external_reference=${encodeURIComponent(referencia)}&sort=date_created&criteria=desc&limit=20`)).results ?? []
