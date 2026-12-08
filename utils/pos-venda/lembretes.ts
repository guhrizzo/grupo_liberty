import 'server-only'
import { avisarVencimento } from './avisos'
import { contratosPosVenda } from './repositorio'
import { hojePosVenda, pendentePosVenda, type ContratoPosVenda } from './modelo'

const DIAS_DE_AVISO = [3, 0] as const

function somaDias(dia: string, dias: number) {
  const d = new Date(`${dia}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}

/** Lembra de cobranças que vencem em 3 dias e no próprio dia. Cada lembrete é enviado uma única vez por cobrança. */
export async function processarLembretesPosVenda() {
  const hoje = hojePosVenda()
  const ativos = await contratosPosVenda().where('situacao', '==', 'ativo').limit(1000).get()
  let avisos = 0
  for (const doc of ativos.docs) {
    const contrato = doc.data() as ContratoPosVenda
    for (const dias of DIAS_DE_AVISO) {
      const alvo = somaDias(hoje, dias)
      const cobrancas = await doc.ref.collection('mensalidades').where('vencimento', '==', alvo).get()
      for (const m of cobrancas.docs) {
        if (!pendentePosVenda(String(m.get('status'))) || m.get('status') === 'OVERDUE') continue
        await avisarVencimento(contrato, { id: m.id, vencimento: alvo, valor: Number(m.get('valor')), status: String(m.get('status')) }, dias)
        avisos++
      }
    }
  }
  return avisos
}
