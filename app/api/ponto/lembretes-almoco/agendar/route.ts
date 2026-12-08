import { createHash, timingSafeEqual } from 'node:crypto'
import { Client } from '@upstash/qstash'
import { lerLembreteAlmoco } from '@/utils/ponto/almoco'

export async function POST(request: Request) {
  const segredo = process.env.PONTO_API_SECRET
  const token = process.env.QSTASH_TOKEN
  const destino = process.env.PONTO_ALMOCO_QSTASH_URL
  if (!segredo || segredo.length < 16 || !token || !destino) {
    return Response.json({ erro: 'Agendamento indisponível.' }, { status: 503 })
  }

  const hash = (valor: string) => createHash('sha256').update(valor).digest()
  if (!timingSafeEqual(hash(request.headers.get('authorization') ?? ''), hash(`Bearer ${segredo}`))) {
    return Response.json({ erro: 'Não autorizado.' }, { status: 401 })
  }

  const lembrete = lerLembreteAlmoco(await request.json().catch(() => null))
  if (!lembrete) return Response.json({ agendado: false })
  const agora = Date.now()
  if (lembrete.retorno <= agora) return Response.json({ agendado: false })

  try {
    await new Client({ token }).publishJSON({
      url: destino,
      body: { email: lembrete.email, dia: lembrete.dia, saida: new Date(lembrete.saida).toISOString() },
      notBefore: Math.ceil(Math.max(agora, lembrete.aviso) / 1000),
      deduplicationId: hash(`${lembrete.email}:${lembrete.dia}:${lembrete.saida}`).toString('hex'),
    })
    return Response.json({ agendado: true })
  } catch {
    console.error('[ponto/almoco] QStash indisponível para agendar.')
    return Response.json({ erro: 'Falha ao agendar.' }, { status: 503 })
  }
}
