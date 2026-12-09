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
  if (!resposta.ok) {
    // Só mensagem e código do erro (nunca o corpo enviado), para o log mostrar o motivo da recusa.
    const detalhe = await resposta.json().catch(() => null) as { message?: string; error?: string; cause?: { code?: string | number; description?: string }[] } | null
    const motivo = [detalhe?.message ?? detalhe?.error, ...(detalhe?.cause ?? []).map((c) => `${c.code ?? ''} ${c.description ?? ''}`.trim())].filter(Boolean).join(' | ')
    throw new MercadoPagoError(resposta.status, `Mercado Pago respondeu ${resposta.status}${motivo ? `: ${motivo}` : ''}.`)
  }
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

export interface PagamentoCriadoMP extends PagamentoMP {
  point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string; ticket_url?: string } }
  transaction_details?: { external_resource_url?: string }
  barcode?: { content?: string }
}

export interface DadosPagamentoMP {
  referencia: string; descricao: string; valor: number; urlNotificacao: string
  metodo: string
  pagador: { email: string; nome: string; sobrenome: string; tipoDocumento: 'CPF' | 'CNPJ'; documento: string }
  endereco?: { cep: string; rua: string; numero: string; bairro: string; cidade: string; uf: string }
  cartao?: { token: string; parcelas: number; emissor?: string }
}

/** Pagamento do checkout transparente: Pix, boleto ou cartão (com o token gerado no navegador). */
export const criarPagamentoMP = (d: DadosPagamentoMP) => chamar<PagamentoCriadoMP>('/v1/payments', {
  chaveIdempotencia: `pagamento-${d.referencia}-${d.metodo}${d.cartao ? `-${d.cartao.token.slice(-8)}` : ''}`,
  corpo: {
    transaction_amount: d.valor,
    description: d.descricao,
    payment_method_id: d.metodo,
    external_reference: d.referencia,
    notification_url: d.urlNotificacao,
    statement_descriptor: 'LIBERTY CAR',
    payer: {
      email: d.pagador.email,
      first_name: d.pagador.nome,
      last_name: d.pagador.sobrenome,
      identification: { type: d.pagador.tipoDocumento, number: d.pagador.documento },
      ...(d.endereco ? { address: {
        zip_code: d.endereco.cep, street_name: d.endereco.rua, street_number: d.endereco.numero,
        neighborhood: d.endereco.bairro, city: d.endereco.cidade, federal_unit: d.endereco.uf,
      } } : {}),
    },
    ...(d.cartao ? { token: d.cartao.token, installments: d.cartao.parcelas, ...(d.cartao.emissor ? { issuer_id: d.cartao.emissor } : {}) } : {}),
  },
})

/** Assinatura mensal paga com cartão, sem sair do site: a autorização vem do token do cartão. */
export const criarAssinaturaCartaoMP = (dados: {
  referencia: string; motivo: string; valor: number; email: string; urlRetorno: string; token: string
}) => chamar<AssinaturaMP>('/preapproval', {
  chaveIdempotencia: `assinatura-cartao-${dados.referencia}-${dados.token.slice(-8)}`,
  corpo: {
    reason: dados.motivo,
    external_reference: dados.referencia,
    payer_email: dados.email,
    card_token_id: dados.token,
    back_url: dados.urlRetorno,
    status: 'authorized',
    auto_recurring: { frequency: 1, frequency_type: 'months', transaction_amount: dados.valor, currency_id: 'BRL' },
  },
})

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
