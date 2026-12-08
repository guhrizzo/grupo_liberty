import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * Confere o cabeçalho `x-signature` das notificações do Mercado Pago:
 * HMAC-SHA256 (hex) de `id:<data.id>;request-id:<x-request-id>;ts:<ts>;` com o segredo do webhook.
 * Partes ausentes saem do texto assinado. `data.id` alfanumérico vem em minúsculas.
 */
export function assinaturaWebhookValida(
  { assinatura, requestId, dataId }: { assinatura: string | null; requestId: string | null; dataId: string | null },
  segredo: string | undefined,
  agora = Date.now(),
  toleranciaMs = 10 * 60 * 1000,
) {
  if (!segredo || !assinatura) return false
  const partes = Object.fromEntries(assinatura.split(',').map((p) => {
    const i = p.indexOf('=')
    return [p.slice(0, i).trim(), p.slice(i + 1).trim()]
  }))
  const ts = partes.ts
  const v1 = partes.v1
  if (!ts || !v1 || !/^\d+$/.test(ts) || !/^[0-9a-f]{64}$/i.test(v1)) return false
  // O timestamp pode vir em segundos ou milissegundos.
  const emMs = ts.length <= 11 ? Number(ts) * 1000 : Number(ts)
  if (Math.abs(agora - emMs) > toleranciaMs) return false

  const id = dataId && /^[A-Za-z0-9]+$/.test(dataId) ? dataId.toLowerCase() : dataId
  const manifesto = `${id ? `id:${id};` : ''}${requestId ? `request-id:${requestId};` : ''}ts:${ts};`
  const esperado = createHmac('sha256', segredo).update(manifesto).digest()
  const recebido = Buffer.from(v1, 'hex')
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado)
}
