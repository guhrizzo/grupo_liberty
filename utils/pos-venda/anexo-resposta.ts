import 'server-only'
import { adminStorage } from '@/utils/firebase/admin'
import { ANEXO_EXTENSOES, ANEXO_TAMANHO_MAX, type AnexoAcompanhamento } from './acompanhamento-modelo'

const cabecalho = { 'Cache-Control': 'private, no-store' }
export const anexoIndisponivel = () => new Response('Documento indisponível.', { status: 404, headers: cabecalho })

/** Entrega o arquivo para download, conferindo extensão, tipo e tamanho gravados. */
export async function responderAnexo(anexo: AnexoAcompanhamento | null) {
  if (!anexo) return anexoIndisponivel()
  const ext = anexo.path.split('.').at(-1)?.toLowerCase() ?? ''
  if (ANEXO_EXTENSOES[ext] !== anexo.contentType || !(anexo.tamanho > 0 && anexo.tamanho <= ANEXO_TAMANHO_MAX)) return anexoIndisponivel()
  try {
    const [arquivo] = await adminStorage.bucket().file(anexo.path).download()
    return new Response(new Uint8Array(arquivo), {
      headers: {
        ...cabecalho,
        'Content-Type': anexo.contentType,
        'Content-Disposition': `attachment; filename="documento.${ext}"`,
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return anexoIndisponivel()
  }
}
