// Geolocalização do ponto digital — funções puras (testáveis).

import { PRECISAO_MAX_M, RAIO_PONTO_M_PADRAO } from '@/constants/ponto'

export interface Coordenada {
  lat: number
  lng: number
}

export interface LocalEmpresa extends Coordenada {
  raioM: number
}

/** Distância em metros entre dois pontos (fórmula de haversine). */
export function distanciaMetros(a: Coordenada, b: Coordenada): number {
  const R = 6_371_000
  const rad = (g: number) => (g * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function coordenadaValida(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  )
}

/** Lê a localização da empresa das variáveis de ambiente; null se não configurada. */
export function lerLocalEmpresa(env: Record<string, string | undefined>): LocalEmpresa | null {
  const latitude = env.PONTO_EMPRESA_LAT?.trim()
  const longitude = env.PONTO_EMPRESA_LNG?.trim()
  const lat = Number(latitude?.replace(',', '.'))
  const lng = Number(longitude?.replace(',', '.'))
  if (!latitude || !longitude || !coordenadaValida(lat, lng)) return null
  const raio = Number(env.PONTO_RAIO_M)
  return { lat, lng, raioM: Number.isFinite(raio) && raio > 0 ? raio : RAIO_PONTO_M_PADRAO }
}

export function lerLocaisEmpresa(env: Record<string, string | undefined>): LocalEmpresa[] {
  const empresa = lerLocalEmpresa(env)
  // Av. Duque de Caxias, 9-78, Bauru - SP
  const duque = { lat: -22.3282391, lng: -49.0661404, raioM: RAIO_PONTO_M_PADRAO }
  return empresa ? [empresa, duque] : [duque]
}

export type VerificacaoLocal =
  | { ok: true; distanciaM: number }
  | { ok: false; erro: string }

/** Decide se a posição informada libera o ponto digital. */
export function verificarLocal(
  local: LocalEmpresa | readonly LocalEmpresa[],
  pos: { lat: unknown; lng: unknown; precisaoM: unknown },
): VerificacaoLocal {
  if (!coordenadaValida(pos.lat, pos.lng)) return { ok: false, erro: 'Localização inválida.' }
  const precisao = typeof pos.precisaoM === 'number' && Number.isFinite(pos.precisaoM) ? pos.precisaoM : Infinity
  if (precisao > PRECISAO_MAX_M) {
    return { ok: false, erro: 'Sinal de GPS fraco. Vá para um local aberto e tente de novo.' }
  }
  const locais = 'raioM' in local ? [local] : local
  const coordenada = { lat: pos.lat, lng: pos.lng as number }
  let menorDistanciaM = Infinity
  for (const localAutorizado of locais) {
    const distanciaM = distanciaMetros(localAutorizado, coordenada)
    if (distanciaM <= localAutorizado.raioM) menorDistanciaM = Math.min(menorDistanciaM, distanciaM)
  }
  if (!Number.isFinite(menorDistanciaM)) {
    return { ok: false, erro: 'Você precisa estar em um local autorizado para bater o ponto.' }
  }
  return { ok: true, distanciaM: Math.round(menorDistanciaM) }
}
