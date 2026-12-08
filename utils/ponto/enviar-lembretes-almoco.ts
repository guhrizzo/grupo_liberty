import 'server-only'

import { randomUUID } from 'node:crypto'
import { sendNotification } from 'web-push'
import { adminDb } from '@/utils/firebase/admin'
import { FUSO_PONTO, type RegistroPonto } from '@/constants/ponto'
import { janelaLembreteAlmoco, type lerLembreteAlmoco } from './almoco'
import { chamarFolhaUnica } from './folha-unica'
import { COLECAO_PUSH_ALMOCO, inscricaoValida, type configPushAlmoco, type InscricaoAlmoco } from './push-almoco'

type ConfigPush = NonNullable<ReturnType<typeof configPushAlmoco>>
type Lembrete = NonNullable<ReturnType<typeof lerLembreteAlmoco>>

async function buscarRegistro(email: string) {
  const resposta = await chamarFolhaUnica<{ registro: RegistroPonto | null }>('meu_dia', { email })
  if (!resposta.ok) throw new Error('Folha de ponto indisponível.')
  return resposta.registro
}

async function avisarDispositivo(
  ref: FirebaseFirestore.DocumentReference,
  { email, dia, pausa, saida }: Lembrete,
  config: ConfigPush,
) {
  const tentativa = randomUUID()
  const inscricao = await adminDb.runTransaction(async (tx) => {
    const dados = (await tx.get(ref)).data()
    if (dados?.email !== email || dados.enviadoDia === dia) return null
    if (dados.reservaAte > Date.now()) throw new Error('Envio em andamento.')
    const atual = dados.inscricao as InscricaoAlmoco
    if (!inscricaoValida(atual)) return null
    tx.update(ref, { tentativa, reservaAte: Date.now() + 45_000 })
    return atual
  })
  if (!inscricao) return false

  let estado: 'ignorado' | 'enviado' | 'expirado' = 'ignorado'
  try {
    const registro = await buscarRegistro(email)
    if (registro?.data !== dia || Date.parse(registro.batidas.saida_almoco ?? '') !== saida) return false

    const agora = Date.now()
    const retorno = janelaLembreteAlmoco(registro.batidas, pausa, agora)
    if (!retorno) return false

    const horario = new Intl.DateTimeFormat('pt-BR', {
      timeZone: FUSO_PONTO, hour: '2-digit', minute: '2-digit',
    }).format(retorno)
    await sendNotification(inscricao, JSON.stringify({
      corpo: `Seu intervalo termina às ${horario}. Toque para abrir o ponto.`,
      tag: `almoco-${dia}`,
      retorno,
    }), {
      vapidDetails: config,
      TTL: Math.floor((retorno - agora) / 1000),
      timeout: 8_000,
      urgency: 'high',
      topic: `almoco-${dia}`,
    })
    estado = 'enviado'
    return true
  } catch (erro) {
    const status = (erro as { statusCode?: number }).statusCode
    if (status === 404 || status === 410) {
      estado = 'expirado'
      return false
    }
    throw new Error(`Falha ao processar o lembrete de almoço (${status ?? 'indisponível'}).`)
  } finally {
    await adminDb.runTransaction(async (tx) => {
      const atual = (await tx.get(ref)).data()
      if (atual?.tentativa !== tentativa) return
      if (estado === 'expirado') tx.delete(ref)
      else tx.update(ref, {
        tentativa: null,
        reservaAte: 0,
        ...(estado === 'enviado' ? { enviadoDia: dia } : {}),
      })
    })
  }
}

export async function enviarLembreteAlmoco(config: ConfigPush, lembrete: Lembrete) {
  const inscritos = await adminDb.collection(COLECAO_PUSH_ALMOCO).where('email', '==', lembrete.email).get()
  const resultados = await Promise.allSettled(inscritos.docs
    .filter((doc) => doc.get('enviadoDia') !== lembrete.dia)
    .map(({ ref }) => avisarDispositivo(ref, lembrete, config)))
  return {
    enviados: resultados.filter((r) => r.status === 'fulfilled' && r.value).length,
    falhas: resultados.filter((r) => r.status === 'rejected').length,
  }
}
