import 'server-only'
import { adminDb } from '@/utils/firebase/admin'
import { servicosInclusos, type ServicoPosVenda } from '@/utils/pos-venda/modelo'
import { modulosDoCliente, type ModuloPortal } from './modelo'

/** Contas da equipe que sempre veem Quitação, mesmo sem pacote (para testar o portal). */
const EMAILS_COM_QUITACAO = ['gurizzo943@gmail.com']

/** Quitação só existe para quem tem pacote (ou o serviço de quitação) ativo; não depende de liberação manual da equipe. */
export async function clienteTemQuitacaoContratada(documento: string, email?: string) {
  if (email && EMAILS_COM_QUITACAO.includes(email.trim().toLowerCase())) return true
  const snap = await adminDb.collection('pos_venda_contratos').where('documento', '==', documento).get()
  return (snap?.docs ?? []).some((doc) =>
    doc.get('situacao') === 'ativo' && servicosInclusos(doc.get('servico') as ServicoPosVenda).includes('quitacao'))
}

/** Módulos que o cliente realmente enxerga: os abertos a todos + os liberados + Quitação, se contratada. */
export async function modulosEfetivos(documento: string, liberados: ModuloPortal[], email?: string): Promise<ModuloPortal[]> {
  const base = modulosDoCliente(liberados)
  return await clienteTemQuitacaoContratada(documento, email) ? [...base, 'quitacao'] : base
}
