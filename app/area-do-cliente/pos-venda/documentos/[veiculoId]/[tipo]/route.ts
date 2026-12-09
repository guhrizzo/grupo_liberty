import { adminStorage } from '@/utils/firebase/admin'
import { clienteAutenticado } from '@/utils/portal/acesso'
import { contaConfiavel } from '@/utils/portal/modelo'
import { obterDocClienteDoComprador } from '@/utils/veiculos/documentos-cliente'
import { tipoDocClienteValido } from '@/utils/veiculos/documentos-cliente-modelo'

export const dynamic = 'force-dynamic'

/** O comprador baixa o contrato de venda / CRLV do próprio veículo (CPF conferido no cadastro do veículo). */
export async function GET(_request: Request, { params }: { params: Promise<{ veiculoId: string; tipo: string }> }) {
  const { veiculoId, tipo } = await params
  const indisponivel = () => new Response('Documento indisponível.', { status: 404, headers: { 'Cache-Control': 'private, no-store' } })
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(veiculoId) || !tipoDocClienteValido(tipo)) return indisponivel()

  const cliente = await clienteAutenticado()
  if (!cliente) return indisponivel()
  const documento = await obterDocClienteDoComprador(veiculoId, tipo, cliente.documento, contaConfiavel(cliente.cadastro))
  if (!documento) return indisponivel()

  try {
    const [arquivo] = await adminStorage.bucket().file(documento.path).download()
    return new Response(new Uint8Array(arquivo), {
      headers: {
        'Content-Type': documento.contentType,
        'Content-Disposition': `inline; filename="${tipo}.${documento.ext}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return indisponivel()
  }
}
