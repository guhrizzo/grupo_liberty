import { describe, expect, it } from 'vitest'
import { PACOTES, pacoteValido, statusMensalidade, valorDoPacote } from './pacotes'

describe('pacotes do pós-venda', () => {
  it('mantém os preços combinados', () => {
    expect(valorDoPacote('seguranca', 'mensal')).toBe(9_900)
    expect(valorDoPacote('quitacao', 'avista')).toBe(89_700)
    expect(valorDoPacote('quitacao', 'mensal')).toBe(8_700)
    expect(valorDoPacote('rastreamento', 'mensal')).toBe(4_790)
  })
  it('só aceita as formas de pagamento previstas', () => {
    expect(valorDoPacote('seguranca', 'avista')).toBeNull()
    expect(valorDoPacote('rastreamento', 'avista')).toBeNull()
    expect(pacoteValido('pacote')).toBe(false)
    expect(Object.keys(PACOTES)).toEqual(['seguranca', 'quitacao', 'rastreamento'])
  })
  it('traduz o status do Mercado Pago', () => {
    expect(statusMensalidade('approved')).toBe('RECEIVED')
    expect(statusMensalidade('in_process')).toBe('PENDING')
    expect(statusMensalidade('rejected')).toBe('OVERDUE')
    expect(statusMensalidade('refunded')).toBe('REFUNDED')
  })
})
