import { clienteComPosVenda } from '@/utils/pos-venda/repositorio'
import { anexoDoCliente } from '@/utils/pos-venda/acompanhamento'
import { anexoIndisponivel, responderAnexo } from '@/utils/pos-venda/anexo-resposta'
import { idPosVendaValido } from '@/utils/pos-venda/modelo'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ contratoId: string; tipo: string; registroId: string }> }) {
  const { contratoId, tipo, registroId } = await params
  if (!idPosVendaValido(contratoId) || !idPosVendaValido(registroId) || (tipo !== 'mov' && tipo !== 'neg')) return anexoIndisponivel()
  const cliente = await clienteComPosVenda()
  if (!cliente) return anexoIndisponivel()
  return responderAnexo(await anexoDoCliente(contratoId, cliente.documento, tipo, registroId))
}
