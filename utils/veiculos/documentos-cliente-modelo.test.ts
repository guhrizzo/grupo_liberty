import { describe, expect, it } from 'vitest'
import { prazoDasParcelas } from './documentos-cliente-modelo'

describe('prazoDasParcelas', () => {
  it('sem parcelas não há prazo', () => {
    expect(prazoDasParcelas([])).toBeNull()
  })
  it('todas concluídas = quitado', () => {
    expect(prazoDasParcelas([{ data: '2026-01-10', status: 'concluido' }])).toEqual({ quitado: true })
  })
  it('conta as abertas e usa o último vencimento', () => {
    expect(prazoDasParcelas([
      { data: '2026-01-10', status: 'concluido' },
      { data: '2027-03-10', status: 'pendente' },
      { data: '2026-12-10', status: 'pendente' },
    ])).toEqual({ restantes: 2, ate: '2027-03-10' })
  })
})
