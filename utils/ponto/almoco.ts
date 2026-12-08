import type { Batidas } from '@/constants/ponto'

export const PAUSAS_ALMOCO_MIN = new Map([
  ['alesisquiojau@gmail.com', 120],
  ['jhessycamalaquias1@gmail.com', 90],
])

export function janelaLembreteAlmoco(batidas: Batidas, pausaMin: number, agora: number) {
  if (!batidas.saida_almoco || batidas.volta_almoco) return null
  const retorno = Date.parse(batidas.saida_almoco) + pausaMin * 60_000
  return agora >= retorno - 10 * 60_000 && agora < retorno ? retorno : null
}


export function lerLembreteAlmoco(valor: unknown) {
  if (!valor || typeof valor !== 'object') return null
  const { email, dia, saida } = valor as Record<string, unknown>
  if (typeof email !== 'string' || typeof dia !== 'string' || typeof saida !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(dia)) return null

  const pausa = PAUSAS_ALMOCO_MIN.get(email)
  const instante = Date.parse(saida)
  if (!pausa || !Number.isFinite(instante)) return null
  const retorno = instante + pausa * 60_000
  return { email, dia, saida: instante, pausa, aviso: retorno - 10 * 60_000, retorno }
}
