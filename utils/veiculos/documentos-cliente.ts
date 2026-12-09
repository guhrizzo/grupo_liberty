import 'server-only'
import { adminDb } from '@/utils/firebase/admin'
import { vendaPosVenda } from '@/utils/pos-venda/vinculo'
import {
  DOC_CLIENTE_EXTENSOES, DOC_CLIENTE_TAMANHO_MAX, TIPOS_DOC_CLIENTE, idDocCliente, prazoDasParcelas,
  type DocClienteResumo, type TipoDocCliente,
} from './documentos-cliente-modelo'

export const docsCliente = () => adminDb.collection('veiculo_docs_cliente')

export const caminhoDocCliente = (veiculoId: string, tipo: TipoDocCliente, ext: string) =>
  `veiculos/${veiculoId}/cliente/${tipo}.${ext}`

/** Documentos já enviados para o comprador, na ordem de TIPOS_DOC_CLIENTE. */
export async function listarDocsCliente(veiculoId: string): Promise<DocClienteResumo[]> {
  const docs = await adminDb.getAll(...TIPOS_DOC_CLIENTE.map(({ id }) => docsCliente().doc(idDocCliente(veiculoId, id))))
  return docs.flatMap((doc, i) => {
    const { id, label } = TIPOS_DOC_CLIENTE[i]
    return doc.exists && doc.get('veiculoId') === veiculoId && doc.get('tipo') === id
      ? [{ tipo: id, nome: label, enviadoEm: String(doc.get('enviadoEm') ?? '') }]
      : []
  })
}

/** Parcelas da venda lançadas no Financeiro (`venda_<id>_<n>`); a venda à vista não gera prazo. */
export async function prazoQuitacaoVeiculo(veiculoId: string) {
  const snap = await adminDb.collection('transacoes').where('origemVeiculoId', '==', veiculoId).get()
  const parcelas = snap.docs
    .filter((doc) => doc.id.startsWith(`venda_${veiculoId}_`))
    .map((doc) => ({ data: String(doc.get('data') ?? ''), status: String(doc.get('status') ?? '') }))
    .filter(({ data }) => /^\d{4}-\d{2}-\d{2}$/.test(data))
  return prazoDasParcelas(parcelas)
}

/** Arquivo do comprador: só libera se o CPF do comprador cadastrado no veículo for o do cliente logado. */
export async function obterDocClienteDoComprador(veiculoId: string, tipo: TipoDocCliente, documento: string) {
  const [veiculo, doc] = await adminDb.getAll(adminDb.collection('veiculos').doc(veiculoId), docsCliente().doc(idDocCliente(veiculoId, tipo)))
  if (vendaPosVenda(veiculo.data())?.documento !== documento) return null
  const path = doc.get('storagePath')
  const tamanho = Number(doc.get('size'))
  const contentType = String(doc.get('contentType') ?? '')
  const ext = typeof path === 'string' ? path.split('.').at(-1) ?? '' : ''
  if (doc.get('veiculoId') !== veiculoId || doc.get('tipo') !== tipo ||
    typeof path !== 'string' || !path.startsWith(`veiculos/${veiculoId}/cliente/`) ||
    !(tamanho > 0 && tamanho <= DOC_CLIENTE_TAMANHO_MAX) ||
    !Object.hasOwn(DOC_CLIENTE_EXTENSOES, ext) || DOC_CLIENTE_EXTENSOES[ext] !== contentType) return null
  return { path, contentType, ext }
}
