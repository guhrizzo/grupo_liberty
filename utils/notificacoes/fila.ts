import 'server-only'
import { createHash } from 'node:crypto'
import { Resend } from 'resend'
import { adminDb } from '@/utils/firebase/admin'
import { clientesPortal, type CadastroPortal } from '@/utils/portal/acesso'
import { normalizarEmail, type ModuloPortal } from '@/utils/portal/modelo'
import { renderEmailNotificacao, type ConteudoEmail } from './modelo'

const FROM = 'Liberty Car <noreply@grupolibertycar.com.br>'
const MAX_TENTATIVAS = 5
const fila = () => adminDb.collection('notificacoes_email')

export type Notificacao = ConteudoEmail & {
  /** Cliente que recebe (o e-mail vem do cadastro do portal, no momento do envio). */
  documento: string
  /** O módulo precisa estar liberado para o cliente, senão o aviso é descartado. */
  modulo: ModuloPortal
  assunto: string
}

type Registro = Notificacao & { situacao: 'pendente' | 'enviada' | 'descartada' | 'falhou'; tentativas: number; criadoEm: string }

/** O id é derivado da chave: o mesmo fato (ex.: o mesmo pagamento) nunca gera dois avisos. */
const idDaChave = (chave: string) => createHash('sha256').update(chave).digest('hex')

/**
 * Registra o aviso e tenta enviar na hora. Nunca lança: um e-mail que falha não pode quebrar a operação
 * que o originou, e o cron reenvia o que ficar pendente.
 */
export async function enfileirarNotificacao(chave: string, notificacao: Notificacao) {
  try {
    const ref = fila().doc(idDaChave(chave))
    try {
      await ref.create({ ...notificacao, chave, situacao: 'pendente', tentativas: 0, criadoEm: new Date().toISOString() } satisfies Registro & { chave: string })
    } catch (erro) {
      // Já existe: o aviso foi (ou será) enviado pelo registro anterior.
      if ((erro as { code?: number | string })?.code === 6 || (erro as { code?: string })?.code === 'already-exists') return
      throw erro
    }
    await enviarNotificacao(ref.id)
  } catch {
    console.warn('[notificacoes] Não foi possível registrar ou enviar um aviso.')
  }
}

export async function enviarNotificacao(id: string) {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return false
  const ref = fila().doc(id)
  try {
    const reg = (await ref.get()).data() as Registro | undefined
    if (!reg || reg.situacao !== 'pendente') return false

    const cadastro = (await clientesPortal().doc(reg.documento).get()).get('portal') as CadastroPortal | undefined
    const email = normalizarEmail(cadastro?.email)
    if (!cadastro?.ativo || !cadastro.modulos.includes(reg.modulo) || !email) {
      await ref.update({ situacao: 'descartada' })
      return false
    }

    const { subject, text, html } = renderEmailNotificacao(reg, reg.assunto)
    const { error } = await new Resend(apiKey).emails.send({ from: FROM, to: email, subject, text, html }, { idempotencyKey: `notificacao-${id}` })
    if (error) throw new Error('Resend recusou o aviso.')
    await ref.update({ situacao: 'enviada', enviadaEm: new Date().toISOString() })
    return true
  } catch {
    const tentativas = (((await ref.get()).get('tentativas') as number | undefined) ?? 0) + 1
    await ref.update({ tentativas, ...(tentativas >= MAX_TENTATIVAS ? { situacao: 'falhou' } : {}) }).catch(() => {})
    return false
  }
}

/** Reenvia os avisos pendentes (chamado pelo cron). */
export async function processarFilaNotificacoes() {
  if (!process.env.RESEND_API_KEY) return 0
  const pendentes = await fila().where('situacao', '==', 'pendente').limit(40).get()
  let enviadas = 0
  for (const { id } of pendentes.docs) if (await enviarNotificacao(id)) enviadas++
  return enviadas
}
