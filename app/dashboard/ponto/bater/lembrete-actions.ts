'use server'

import { adminDb } from '@/utils/firebase/admin'
import { getSessionUser } from '@/utils/permissions'
import { PAUSAS_ALMOCO_MIN } from '@/utils/ponto/almoco'
import {
  configPushAlmoco,
  documentoPushAlmoco,
  inscricaoValida,
  type InscricaoAlmoco,
} from '@/utils/ponto/push-almoco'

export async function salvarLembreteAlmoco(inscricao: InscricaoAlmoco, ativo: boolean) {
  const email = (await getSessionUser())?.email?.trim().toLowerCase()
  if (!email || !PAUSAS_ALMOCO_MIN.has(email) || !inscricaoValida(inscricao) ||
      typeof ativo !== 'boolean' || (ativo && !configPushAlmoco())) return false

  const ref = documentoPushAlmoco(inscricao.endpoint)
  return adminDb.runTransaction(async (tx) => {
    const anterior = (await tx.get(ref)).data()
    if (!ativo) {
      if (anterior?.email === email) tx.delete(ref)
    } else if (anterior?.email === email) {
      tx.update(ref, { inscricao: { endpoint: inscricao.endpoint, keys: inscricao.keys } })
    } else {
      tx.set(ref, { email, inscricao: { endpoint: inscricao.endpoint, keys: inscricao.keys } })
    }
    return true
  })
}

export async function lembreteAlmocoAtivo(endpoint: string) {
  const email = (await getSessionUser())?.email?.trim().toLowerCase()
  if (!email || !PAUSAS_ALMOCO_MIN.has(email) ||
      typeof endpoint !== 'string' || endpoint.length > 2048) return false
  return (await documentoPushAlmoco(endpoint).get()).get('email') === email
}
