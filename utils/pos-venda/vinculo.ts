import { createHmac } from 'node:crypto'
import { documentoQuitacao } from '@/utils/quitacoes/vinculo'
import { normalizarDocumento } from '@/utils/portal/documento'

export function chaveComprador(documento: unknown) {
  const segredo = process.env.PORTAL_POS_VENDA_INDEX_KEY || process.env.PORTAL_QUITACAO_INDEX_KEY || process.env.FIREBASE_PRIVATE_KEY
  const normalizado = normalizarDocumento(documento)
  if (!segredo || !normalizado) return null
  return createHmac('sha256', segredo.replace(/\\n/g, '\n')).update(`pos-venda-comprador:${normalizado}`).digest('hex')
}

export function vendaPosVenda(dados?: FirebaseFirestore.DocumentData) {
  if (!dados || dados.terceiro === true || !dados.vendidoEm) return null
  const documento = documentoQuitacao(dados.cpfCliente)
  const chave = chaveComprador(documento)
  const referencia = typeof dados.vendidoRegistradoEm === 'string' && dados.vendidoRegistradoEm ? dados.vendidoRegistradoEm : dados.vendidoEm
  if (!chave || typeof referencia !== 'string' || !Number.isFinite(Date.parse(referencia))) return null
  return {
    documento,
    vinculo: `${chave}:${referencia}`,
    nome: ['marca', 'modelo', 'ano'].map((campo) => String(dados[campo] || '')).filter(Boolean).join(' ') || 'Veículo',
    placa: String(dados.placa || ''),
    data: String(dados.vendidoEm),
  }
}

/** Comprador vinculado ao veículo (aba Comprador), com ou sem venda registrada. Só exige um CPF/CNPJ válido e que o veículo não seja de terceiro. */
export function compradorDoVeiculo(dados?: FirebaseFirestore.DocumentData) {
  if (!dados || dados.terceiro === true) return null
  const documento = documentoQuitacao(dados.cpfCliente)
  if (!documento) return null
  const data = [dados.vendidoEm, dados.updated_at, dados.created_at].find((v): v is string => typeof v === 'string' && v !== '') ?? ''
  return {
    documento,
    nome: ['marca', 'modelo', 'ano'].map((campo) => String(dados[campo] || '')).filter(Boolean).join(' ') || 'Veículo',
    placa: String(dados.placa || ''),
    data,
  }
}
