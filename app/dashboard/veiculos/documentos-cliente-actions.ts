'use server'

import { adminDb, adminStorage } from '@/utils/firebase/admin'
import { assertPodeGerenciarVeiculos } from '@/utils/permissions'
import { caminhoDocCliente, docsCliente, listarDocsCliente } from '@/utils/veiculos/documentos-cliente'
import {
  DOC_CLIENTE_EXTENSOES, DOC_CLIENTE_TAMANHO_MAX, idDocCliente, tipoDocClienteValido, type DocClienteResumo,
} from '@/utils/veiculos/documentos-cliente-modelo'

type Resposta = { error?: string; docs?: DocClienteResumo[] }

const idValido = (valor: unknown): valor is string => typeof valor === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(valor)

export async function listarDocsClienteAction(veiculoId: string): Promise<Resposta> {
  try { await assertPodeGerenciarVeiculos() } catch { return { error: 'Acesso negado.' } }
  if (!idValido(veiculoId)) return { error: 'Veículo inválido.' }
  return { docs: await listarDocsCliente(veiculoId) }
}

export async function enviarDocClienteAction(formData: FormData): Promise<Resposta> {
  let uid: string
  try { uid = (await assertPodeGerenciarVeiculos()).uid } catch { return { error: 'Acesso negado.' } }

  const veiculoId = formData.get('veiculoId')
  const tipo = formData.get('tipo')
  const arquivo = formData.get('arquivo')
  if (!idValido(veiculoId) || !tipoDocClienteValido(tipo)) return { error: 'Dados inválidos.' }
  if (!(arquivo instanceof File) || arquivo.size === 0) return { error: 'Selecione um arquivo.' }
  if (arquivo.size > DOC_CLIENTE_TAMANHO_MAX) return { error: 'O arquivo passa de 4 MB. Reduza o tamanho e tente de novo.' }
  const ext = arquivo.name.split('.').pop()?.toLowerCase() ?? ''
  if (!Object.hasOwn(DOC_CLIENTE_EXTENSOES, ext)) return { error: 'Envie um PDF ou uma imagem (JPG, PNG ou WebP).' }

  if (!(await adminDb.collection('veiculos').doc(veiculoId).get()).exists) return { error: 'Veículo não encontrado.' }

  try {
    const ref = docsCliente().doc(idDocCliente(veiculoId, tipo))
    const anterior = await ref.get()
    const bucket = adminStorage.bucket()
    const path = caminhoDocCliente(veiculoId, tipo, ext)
    const contentType = DOC_CLIENTE_EXTENSOES[ext]
    await bucket.file(path).save(Buffer.from(await arquivo.arrayBuffer()), { contentType, resumable: false })
    // Troca de PDF por imagem (ou o inverso) deixaria o arquivo antigo órfão.
    const antigo = anterior.get('storagePath')
    if (typeof antigo === 'string' && antigo !== path) await bucket.file(antigo).delete().catch(() => {})
    await ref.set({
      veiculoId, tipo, storagePath: path, contentType, size: arquivo.size,
      fileName: arquivo.name.slice(0, 200), enviadoEm: new Date().toISOString(), enviadoPorUid: uid,
    })
    return { docs: await listarDocsCliente(veiculoId) }
  } catch (err) {
    console.error('Erro ao enviar documento do cliente:', err)
    return { error: 'Não foi possível enviar o arquivo. Tente novamente.' }
  }
}

export async function removerDocClienteAction(veiculoId: string, tipo: string): Promise<Resposta> {
  try { await assertPodeGerenciarVeiculos() } catch { return { error: 'Acesso negado.' } }
  if (!idValido(veiculoId) || !tipoDocClienteValido(tipo)) return { error: 'Dados inválidos.' }
  try {
    const ref = docsCliente().doc(idDocCliente(veiculoId, tipo))
    const path = (await ref.get()).get('storagePath')
    if (typeof path === 'string' && path.startsWith(`veiculos/${veiculoId}/cliente/`)) {
      await adminStorage.bucket().file(path).delete().catch(() => {})
    }
    await ref.delete()
    return { docs: await listarDocsCliente(veiculoId) }
  } catch (err) {
    console.error('Erro ao remover documento do cliente:', err)
    return { error: 'Não foi possível remover o arquivo.' }
  }
}
