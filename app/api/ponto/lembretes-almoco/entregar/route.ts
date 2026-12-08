import { Receiver } from '@upstash/qstash'
import { lerLembreteAlmoco } from '@/utils/ponto/almoco'
import { enviarLembreteAlmoco } from '@/utils/ponto/enviar-lembretes-almoco'
import { configPushAlmoco } from '@/utils/ponto/push-almoco'

export async function POST(request: Request) {
  const currentSigningKey = process.env.QSTASH_CURRENT_SIGNING_KEY
  const nextSigningKey = process.env.QSTASH_NEXT_SIGNING_KEY
  const url = process.env.PONTO_ALMOCO_QSTASH_URL
  if (!currentSigningKey || !nextSigningKey || !url) {
    return Response.json({ erro: 'Entrega indisponível.' }, { status: 503 })
  }
  const signature = request.headers.get('upstash-signature')
  if (!signature) return Response.json({ erro: 'Não autorizado.' }, { status: 401 })

  const body = await request.text()
  const receiver = new Receiver({ currentSigningKey, nextSigningKey })
  const autorizado = await receiver.verify({ signature, body, url }).catch(() => false)
  if (!autorizado) return Response.json({ erro: 'Não autorizado.' }, { status: 401 })

  let conteudo: unknown
  try {
    conteudo = JSON.parse(body)
  } catch {
    return Response.json({ enviados: 0 })
  }
  const lembrete = lerLembreteAlmoco(conteudo)
  if (!lembrete || Date.now() >= lembrete.retorno) return Response.json({ enviados: 0 })
  const config = configPushAlmoco()
  if (!config || Date.now() < lembrete.aviso) {
    return Response.json({ erro: 'Entrega indisponível.' }, { status: 503 })
  }

  const resultado = await enviarLembreteAlmoco(config, lembrete)
  return Response.json(resultado, { status: resultado.falhas ? 503 : 200 })
}
