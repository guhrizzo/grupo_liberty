import { describe, expect, it } from 'vitest'
import { mesmoTelefone, normalizarTelefone, telefoneE164 } from './telefone'

describe('telefone do portal', () => {
  it('normaliza máscaras e o prefixo +55', () => {
    expect(normalizarTelefone('(14) 99999-9999')).toBe('14999999999')
    expect(normalizarTelefone('+55 14 99999-9999')).toBe('14999999999')
    expect(normalizarTelefone('14 3333-4444')).toBe('1433334444')
  })
  it('recusa números inválidos', () => {
    expect(normalizarTelefone('12345')).toBe('')
    expect(normalizarTelefone('00999999999')).toBe('')
    expect(normalizarTelefone(undefined)).toBe('')
  })
  it('compara números em formatos diferentes', () => {
    expect(mesmoTelefone('(14) 99999-9999', '+5514999999999')).toBe(true)
    expect(mesmoTelefone('(14) 99999-9999', '+5514988888888')).toBe(false)
    expect(mesmoTelefone('', '')).toBe(false)
  })
  it('monta o formato internacional', () => {
    expect(telefoneE164('14999999999')).toBe('+5514999999999')
  })
})
