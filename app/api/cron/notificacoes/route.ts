import { processarFilaNotificacoes } from '@/utils/notificacoes/fila'
import { processarLembretesPosVenda } from '@/utils/pos-venda/lembretes'

export const dynamic = 'force-dynamic'

/** Diário: gera os lembretes de vencimento do pós-venda e reenvia os avisos que ficaram pendentes. */
export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET
  if (!segredo || request.headers.get('authorization') !== `Bearer ${segredo}`) {
    return Response.json({ error: 'Não autorizado.' }, { status: 401 })
  }

  const lembretes = await processarLembretesPosVenda().catch(() => -1)
  const reenviados = await processarFilaNotificacoes().catch(() => -1)
  return Response.json({ lembretes, reenviados })
}
