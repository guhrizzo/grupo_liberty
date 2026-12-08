import { getSessionUser, hasPageAccess } from '@/utils/permissions'
import { contratosPosVenda } from '@/utils/pos-venda/repositorio'
import { anexoIndisponivel, responderAnexo } from '@/utils/pos-venda/anexo-resposta'
import { idPosVendaValido } from '@/utils/pos-venda/modelo'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ contratoId: string; tipo: string; registroId: string }> }) {
  const { contratoId, tipo, registroId } = await params
  if (!idPosVendaValido(contratoId) || !idPosVendaValido(registroId) || (tipo !== 'mov' && tipo !== 'neg')) return anexoIndisponivel()
  const usuario = await getSessionUser()
  if (!usuario || !hasPageAccess(usuario, 'pos_venda') || !hasPageAccess(usuario, tipo === 'mov' ? 'juridico' : 'veiculos')) return anexoIndisponivel()
  const dados = (await contratosPosVenda().doc(contratoId).collection(tipo === 'mov' ? 'andamentos' : 'negociacoes').doc(registroId).get()).get('anexo')
  const anexo = dados && typeof dados.path === 'string' && dados.path.startsWith(`pos-venda/${contratoId}/`)
    ? { path: dados.path, nome: String(dados.nome ?? ''), tamanho: Number(dados.tamanho), contentType: String(dados.contentType ?? '') } : null
  return responderAnexo(anexo)
}
