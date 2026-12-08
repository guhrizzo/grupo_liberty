import { describe, expect, it } from 'vitest'
import { mascararPlaca, aporteDentroDoLimite, percentualParaBp, retornoDoAporte, somarDias, taxaAplicavel, TAXAS_PADRAO } from './carros-modelo'

describe('carros de investimento', () => {
  it('lê percentuais em pontos-base', () => {
    expect(percentualParaBp('10')).toBe(1000)
    expect(percentualParaBp('8,5')).toBe(850)
    expect(percentualParaBp('0')).toBeNull()
    expect(percentualParaBp('abc')).toBeNull()
    expect(percentualParaBp('101')).toBeNull()
  })
  it('aplica 10% na primeira rodada e 8% nas demais', () => {
    expect(taxaAplicavel(TAXAS_PADRAO, 'primeira', 'd30')).toBe(1000)
    expect(taxaAplicavel(TAXAS_PADRAO, 'demais', 'venda')).toBe(800)
    expect(retornoDoAporte(100_000, 1000)).toBe(110_000)
    expect(retornoDoAporte(100_001, 800)).toBe(108_001)
  })
  it('respeita meta, reservas e mínimo', () => {
    const carro = { metaCentavos: 1_000_000, captadoCentavos: 600_000, reservadoCentavos: 300_000, minimoCentavos: 50_000 }
    expect(aporteDentroDoLimite(carro, 100_000)).toBe(true)
    expect(aporteDentroDoLimite(carro, 100_001)).toBe(false)
    expect(aporteDentroDoLimite({ ...carro, reservadoCentavos: 0 }, 10_000)).toBe(false)
    expect(aporteDentroDoLimite({ ...carro, captadoCentavos: 980_000, reservadoCentavos: 0 }, 20_000)).toBe(true)
    expect(aporteDentroDoLimite(carro, 0)).toBe(false)
  })
  it('soma dias na data de São Paulo', () => {
    expect(somarDias('2026-12-08T15:00:00.000Z', 30)).toBe('2027-01-07')
  })
  it('mostra só o primeiro e o último caractere da placa', () => {
    expect(mascararPlaca('ABC1D23')).toBe('A•••••3')
    expect(mascararPlaca('abc-1234')).toBe('A•••••4')
    expect(mascararPlaca('')).toBeNull()
    expect(mascararPlaca(undefined)).toBeNull()
  })
})
