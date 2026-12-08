import { describe, expect, it } from 'vitest'
import { janelaLembreteAlmoco, lerLembreteAlmoco } from './almoco'

describe('janela do lembrete de almoço', () => {
  const saida = '2026-11-27T15:00:00Z'
  const batidas = { saida_almoco: saida }

  it.each([
    ['alesisquiojau@gmail.com', '2026-11-27T16:50:00Z'],
    ['jhessycamalaquias1@gmail.com', '2026-11-27T16:20:00Z'],
  ])('calcula o agendamento para %s', (email, aviso) => {
    const lembrete = lerLembreteAlmoco({ email, dia: '2026-11-27', saida })
    expect(lembrete?.aviso).toBe(Date.parse(aviso))
  })

  it.each([120, 90])('abre 10 minutos antes do fim da pausa de %i minutos', (pausa) => {
    const retorno = Date.parse(saida) + pausa * 60_000
    const lembrete = retorno - 10 * 60_000
    expect(janelaLembreteAlmoco(batidas, pausa, lembrete - 1)).toBeNull()
    expect(janelaLembreteAlmoco(batidas, pausa, lembrete)).toBe(retorno)
    expect(janelaLembreteAlmoco(batidas, pausa, retorno - 1)).toBe(retorno)
    expect(janelaLembreteAlmoco(batidas, pausa, retorno)).toBeNull()
  })

  it('suprime o aviso se a volta já foi registrada ou não há saída válida', () => {
    const agora = Date.parse('2026-11-27T16:50:00Z')
    expect(janelaLembreteAlmoco({ ...batidas, volta_almoco: '2026-11-27T16:45:00Z' }, 120, agora)).toBeNull()
    expect(janelaLembreteAlmoco({}, 120, agora)).toBeNull()
    expect(janelaLembreteAlmoco({ saida_almoco: 'inválida' }, 120, agora)).toBeNull()
  })
})
