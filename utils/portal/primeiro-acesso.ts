import 'server-only'
import { adminDb } from '@/utils/firebase/admin'
import { clientesPortal, type CadastroPortal } from './acesso'
import { mesmoTelefone } from './telefone'
import { chaveComprador, compradorDoVeiculo } from '@/utils/pos-venda/vinculo'

/** Celulares que a Liberty já tem do titular: cadastro do portal, perfil e venda do veículo. */
export async function telefonesDoTitular(documento: string) {
  const cliente = await clientesPortal().doc(documento).get()
  const portal = cliente.get('portal') as CadastroPortal | undefined
  const telefones = [cliente.get('contratante.telefone'), portal?.perfil?.telefone]
  const chave = chaveComprador(documento)
  if (chave) {
    const vendas = await adminDb.collection('veiculos').where('portalPosVendaChave', '==', chave).select('cpfCliente', 'terceiro', 'vendidoEm', 'vendidoRegistradoEm', 'updated_at', 'created_at', 'telefoneCliente').get()
    for (const doc of vendas.docs) if (compradorDoVeiculo(doc.data())?.documento === documento) telefones.push(doc.get('telefoneCliente'))
  }
  return { cliente, portal, telefones: telefones.filter((t): t is string => typeof t === 'string' && !!t) }
}

export async function titularComTelefone(documento: string, telefone: unknown) {
  const dados = await telefonesDoTitular(documento)
  if (!dados.portal?.ativo || !dados.telefones.some((t) => mesmoTelefone(t, telefone))) return null
  return dados
}
