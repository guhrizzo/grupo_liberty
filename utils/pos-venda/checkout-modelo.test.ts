import { describe, expect, it } from 'vitest'
import { metodosDaModalidade, pagamentoCheckoutValido } from './checkout-modelo'

const endereco = { cep: '17500-000', rua: 'Rua A', numero: '10', bairro: 'Centro', cidade: 'Marília', uf: 'sp' }

describe('checkout transparente', () => {
  it('assinatura mensal só aceita cartão', () => {
    expect(metodosDaModalidade('mensal')).toEqual(['cartao'])
    expect(pagamentoCheckoutValido({ metodo: 'pix' }, 'mensal')).toBeNull()
    expect(pagamentoCheckoutValido({ metodo: 'boleto', endereco }, 'mensal')).toBeNull()
  })
  it('aceita Pix e boleto à vista, normalizando o endereço', () => {
    expect(pagamentoCheckoutValido({ metodo: 'pix' }, 'avista')).toEqual({ metodo: 'pix' })
    expect(pagamentoCheckoutValido({ metodo: 'boleto', endereco }, 'avista')).toEqual({ metodo: 'boleto', endereco: { ...endereco, cep: '17500000', uf: 'SP' } })
    expect(pagamentoCheckoutValido({ metodo: 'boleto', endereco: { ...endereco, cep: '123' } }, 'avista')).toBeNull()
  })
  it('valida o cartão e limita as parcelas', () => {
    const cartao = { metodo: 'cartao', token: 'a'.repeat(32), bandeira: 'visa', emissor: '25', parcelas: 3 }
    expect(pagamentoCheckoutValido(cartao, 'avista')).toMatchObject({ metodo: 'cartao', parcelas: 3 })
    expect(pagamentoCheckoutValido({ ...cartao, parcelas: 13 }, 'avista')).toBeNull()
    expect(pagamentoCheckoutValido({ ...cartao, parcelas: 2 }, 'mensal')).toBeNull()
    expect(pagamentoCheckoutValido({ ...cartao, token: 'curto' }, 'avista')).toBeNull()
    expect(pagamentoCheckoutValido(null, 'avista')).toBeNull()
  })
})
