import 'server-only'

import { createHash } from 'node:crypto'
import { adminDb } from '@/utils/firebase/admin'

export const COLECAO_PUSH_ALMOCO = 'ponto_push_almoco'

export interface InscricaoAlmoco {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

export function documentoPushAlmoco(endpoint: string) {
  const id = createHash('sha256').update(endpoint).digest('hex')
  return adminDb.collection(COLECAO_PUSH_ALMOCO).doc(id)
}

export function inscricaoValida(inscricao: InscricaoAlmoco): boolean {
  try {
    if (inscricao.endpoint.length > 2048) return false
    const url = new URL(inscricao.endpoint)
    const hosts = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com']
    const hostValido = hosts.includes(url.hostname) || url.hostname.endsWith('.push.apple.com')
    return url.protocol === 'https:' && !url.port && !url.username && !url.password &&
      !url.hash && hostValido &&
      /^[A-Za-z0-9_-]{87}$/.test(inscricao.keys.p256dh) &&
      /^[A-Za-z0-9_-]{22}$/.test(inscricao.keys.auth)
  } catch {
    return false
  }
}

export function configPushAlmoco() {
  const publicKey = process.env.PONTO_PUSH_PUBLIC_KEY
  const privateKey = process.env.PONTO_PUSH_PRIVATE_KEY
  const subject = process.env.PONTO_PUSH_SUBJECT
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null
}
