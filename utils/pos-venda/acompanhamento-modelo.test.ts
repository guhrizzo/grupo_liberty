import { describe, expect, it } from 'vitest'
import {
  dataHoraIso, economiaCentavos, melhorProposta, serieEvolucao, validarAnexo, valorReferencia, type Negociacao,
} from './acompanhamento-modelo'

const n = (id: string, data: string, valorCentavos: number): Negociacao => ({
  id, data, valorCentavos, instituicao: 'Banco', validade: '', responsavel: '', observacoes: '', anexo: null, registradoEm: `${data}T10:00:00Z`,
})
const lista = [n('b', '2026-10-08', 1_650_000), n('a', '2026-09-05', 1_800_000), n('d', '2026-12-08', 1_280_000), n('c', '2026-11-10', 1_480_000)]

describe('acompanhamento de quitação', () => {
  it('escolhe a menor proposta e calcula a economia sobre o valor inicial', () => {
    const melhor = melhorProposta(lista)
    expect(melhor?.id).toBe('d')
    expect(economiaCentavos(valorReferencia(null, lista), melhor!.valorCentavos)).toBe(520_000)
  })
  it('usa o valor inicial informado quando existe', () => {
    expect(valorReferencia({ valorInicialCentavos: 2_000_000, instituicao: '', avaliacao: null, projecao: null }, lista)).toBe(2_000_000)
  })
  it('ordena o gráfico por data sem descartar propostas', () => {
    expect(serieEvolucao(lista).map((p) => p.id)).toEqual(['a', 'b', 'c', 'd'])
  })
  it('não mostra economia quando a proposta subiu', () => {
    expect(economiaCentavos(1_000_000, 1_200_000)).toBe(0)
  })
})

describe('anexos e datas', () => {
  it('aceita só pdf e imagens até 10 MB', () => {
    expect(validarAnexo('Proposta.PDF', 1000)?.contentType).toBe('application/pdf')
    expect(validarAnexo('script.exe', 1000)).toBeNull()
    expect(validarAnexo('a.pdf', 11 * 1024 * 1024)).toBeNull()
    expect(validarAnexo('a.pdf', 0)).toBeNull()
  })
  it('converte data e hora de Brasília', () => {
    expect(dataHoraIso('2026-12-08T09:30')).toBe('2026-12-08T12:30:00.000Z')
    expect(dataHoraIso('08/12/2026')).toBeNull()
  })
})
