import type { Modalidade } from './pacotes'

export type MetodoCheckout = 'pix' | 'cartao' | 'boleto'

export interface EnderecoBoleto { cep: string; rua: string; numero: string; bairro: string; cidade: string; uf: string }

/** O que o navegador envia ao pagar. O valor nunca vem daqui: é sempre o do pacote no servidor. */
export type PagamentoCheckout =
  | { metodo: 'pix' }
  | { metodo: 'boleto'; endereco: EnderecoBoleto }
  | { metodo: 'cartao'; token: string; bandeira: string; emissor?: string; parcelas: number }

export interface ResultadoCheckout {
  erro?: string
  contratoId?: string
  aprovado?: boolean
  pix?: { codigo: string; imagem: string }
  boleto?: { url: string; codigo: string }
}

/** Pix e boleto são pagamentos únicos; a assinatura mensal só aceita cartão. */
export const metodosDaModalidade = (modalidade: Modalidade): MetodoCheckout[] =>
  modalidade === 'avista' ? ['pix', 'cartao', 'boleto'] : ['cartao']

export const rotuloMetodo: Record<MetodoCheckout, string> = { pix: 'Pix', cartao: 'Cartão de crédito', boleto: 'Boleto' }

const texto = (valor: unknown, max: number) => (typeof valor === 'string' ? valor.trim().slice(0, max) : '')

/** Confere o formato do que veio do navegador. Devolve o pagamento limpo ou null se for inválido. */
export function pagamentoCheckoutValido(entrada: unknown, modalidade: Modalidade): PagamentoCheckout | null {
  if (!entrada || typeof entrada !== 'object') return null
  const e = entrada as Record<string, unknown>
  if (typeof e.metodo !== 'string' || !metodosDaModalidade(modalidade).includes(e.metodo as MetodoCheckout)) return null

  if (e.metodo === 'pix') return { metodo: 'pix' }
  if (e.metodo === 'cartao') {
    const token = texto(e.token, 64)
    const bandeira = texto(e.bandeira, 30).toLowerCase()
    const emissor = texto(e.emissor, 12)
    const parcelas = Number(e.parcelas)
    if (!/^[A-Za-z0-9]{16,64}$/.test(token) || !/^[a-z_]{2,30}$/.test(bandeira) || (emissor && !/^\d{1,12}$/.test(emissor))) return null
    if (!Number.isInteger(parcelas) || parcelas < 1 || parcelas > (modalidade === 'avista' ? 12 : 1)) return null
    return { metodo: 'cartao', token, bandeira, ...(emissor ? { emissor } : {}), parcelas }
  }

  const a = (e.endereco ?? {}) as Record<string, unknown>
  const endereco: EnderecoBoleto = {
    cep: texto(a.cep, 9).replace(/\D/g, ''), rua: texto(a.rua, 80), numero: texto(a.numero, 10),
    bairro: texto(a.bairro, 60), cidade: texto(a.cidade, 60), uf: texto(a.uf, 2).toUpperCase(),
  }
  if (!/^\d{8}$/.test(endereco.cep) || !endereco.rua || !endereco.numero || !endereco.bairro || !endereco.cidade || !/^[A-Z]{2}$/.test(endereco.uf)) return null
  return { metodo: 'boleto', endereco }
}

/** Mensagem em português para a recusa do cartão (status_detail do Mercado Pago). */
export function mensagemRecusa(detalhe: string | undefined) {
  switch (detalhe) {
    case 'cc_rejected_insufficient_amount': return 'Saldo ou limite insuficiente. Tente outro cartão ou pague com Pix.'
    case 'cc_rejected_bad_filled_card_number': case 'cc_rejected_bad_filled_date': case 'cc_rejected_bad_filled_security_code':
      return 'Confira os dados do cartão e tente de novo.'
    case 'cc_rejected_call_for_authorize': return 'O banco pede autorização. Fale com o emissor do cartão ou use outro.'
    case 'cc_rejected_card_disabled': return 'Cartão desativado. Ative-o com o banco ou use outro.'
    case 'cc_rejected_high_risk': return 'Pagamento recusado por segurança. Tente com Pix.'
    default: return 'O cartão foi recusado. Tente outro cartão ou pague com Pix.'
  }
}
