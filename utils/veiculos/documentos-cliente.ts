import 'server-only'
import { adminDb } from '@/utils/firebase/admin'
import { chaveComprador, compradorDoVeiculo } from '@/utils/pos-venda/vinculo'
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
export async function obterDocClienteDoComprador(veiculoId: string, tipo: TipoDocCliente, documento: string, confiavel: boolean) {
  if (!confiavel) return null
  const [veiculo, doc] = await adminDb.getAll(adminDb.collection('veiculos').doc(veiculoId), docsCliente().doc(idDocCliente(veiculoId, tipo)))
  if (compradorDoVeiculo(veiculo.data())?.documento !== documento) return null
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

/** Primeira foto utilizável (https ou caminho local), como na lista de Meus veículos. */
const primeiraFoto = (fotos: unknown) =>
  Array.isArray(fotos) ? fotos.find((url): url is string => typeof url === 'string' && (/^https:\/\//i.test(url) || /^\/(?![\/])/.test(url))) ?? null : null

/** Carros do cliente (CPF do comprador no veículo, vendido ou não): dados, prazo e documentos. Independe dos módulos do portal. */
export async function carregarCarrosComprador(documento: string, confiavel: boolean) {
  const chave = chaveComprador(documento)
  if (!chave) return []
  const estoque = await adminDb.collection('veiculos').where('portalPosVendaChave', '==', chave)
    .select('cpfCliente', 'terceiro', 'vendidoEm', 'updated_at', 'created_at', 'marca', 'modelo', 'ano', 'placa', 'fotos').get()
  const vendas = estoque.docs.flatMap((doc) => {
    const venda = compradorDoVeiculo(doc.data())
    return venda?.documento === documento ? [{ id: doc.id, nome: venda.nome, placa: venda.placa, data: venda.data, foto: primeiraFoto(doc.get('fotos')) }] : []
  })
  const carros = await Promise.all(vendas.map(async ({ id, nome, placa, data, foto }) => {
    const [docs, prazo] = await Promise.all([listarDocsCliente(id), prazoQuitacaoVeiculo(id)])
    // Contrato e CRLV só para conta conferida; sem isso o cliente é convidado a confirmar o celular.
    return { id, nome, placa, data, foto, docs: confiavel ? docs : [], docsBloqueados: !confiavel && docs.length > 0, prazo }
  }))
  return carros.sort((a, b) => b.data.localeCompare(a.data))
}

/** Celulares cadastrados pela equipe na aba Comprador dos veículos deste CPF (nunca os que a própria pessoa informou no portal). */
export async function telefonesDosVeiculos(documento: string) {
  const chave = chaveComprador(documento)
  if (!chave) return []
  const estoque = await adminDb.collection('veiculos').where('portalPosVendaChave', '==', chave)
    .select('cpfCliente', 'terceiro', 'telefoneCliente').get()
  return estoque.docs.flatMap((doc) =>
    compradorDoVeiculo(doc.data())?.documento === documento && typeof doc.get('telefoneCliente') === 'string' ? [String(doc.get('telefoneCliente'))] : [])
}
