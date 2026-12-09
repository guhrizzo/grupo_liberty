import { NextRequest } from 'next/server'
import { adminStorage } from '@/utils/firebase/admin'
import { assertPodeGerenciarVeiculos } from '@/utils/permissions'
import { docsCliente } from '@/utils/veiculos/documentos-cliente'
import { idDocCliente, tipoDocClienteValido } from '@/utils/veiculos/documentos-cliente-modelo'

export const dynamic = 'force-dynamic'

/** Equipe abre o contrato de venda / CRLV enviado para o comprador. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string; tipo: string }> }) {
  try { await assertPodeGerenciarVeiculos() } catch { return new Response('Acesso negado.', { status: 403 }) }
  const { id, tipo } = await params
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id) || !tipoDocClienteValido(tipo)) return new Response('ID inválido.', { status: 400 })

  const doc = await docsCliente().doc(idDocCliente(id, tipo)).get()
  const path = doc.get('storagePath')
  if (!doc.exists || doc.get('veiculoId') !== id || typeof path !== 'string' || !path.startsWith(`veiculos/${id}/cliente/`)) {
    return new Response('Arquivo não encontrado.', { status: 404 })
  }
  try {
    const [buffer] = await adminStorage.bucket().file(path).download()
    return new Response(new Uint8Array(buffer), {
      headers: {
        'Content-Type': String(doc.get('contentType') || 'application/octet-stream'),
        'Content-Disposition': `inline; filename="${tipo}.${path.split('.').at(-1)}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return new Response('Arquivo não encontrado.', { status: 404 })
  }
}
