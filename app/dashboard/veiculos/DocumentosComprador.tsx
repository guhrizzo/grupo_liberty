'use client'

import { useEffect, useRef, useState } from 'react'
import { IconFileText, IconLoader2, IconTrash, IconUpload } from '@tabler/icons-react'
import { ConfirmDialog, useToast } from '../../components/ui'
import { enviarDocClienteAction, listarDocsClienteAction, removerDocClienteAction } from './documentos-cliente-actions'
import { DOC_CLIENTE_TAMANHO_MAX, TIPOS_DOC_CLIENTE, type DocClienteResumo, type TipoDocCliente } from '@/utils/veiculos/documentos-cliente-modelo'

/** Contrato de venda e CRLV que o comprador (CPF acima) vê na Área do Cliente. */
export default function DocumentosComprador({ veiculoId }: { veiculoId: string }) {
  const toast = useToast()
  const [docs, setDocs] = useState<DocClienteResumo[] | null>(null)
  const [ocupado, setOcupado] = useState<TipoDocCliente | null>(null)
  const [remover, setRemover] = useState<TipoDocCliente | null>(null)
  const entradas = useRef<Partial<Record<TipoDocCliente, HTMLInputElement | null>>>({})

  useEffect(() => {
    let cancelado = false
    listarDocsClienteAction(veiculoId).then((res) => { if (!cancelado) setDocs(res.docs ?? []) })
    return () => { cancelado = true }
  }, [veiculoId])

  async function enviar(tipo: TipoDocCliente, arquivo?: File) {
    if (!arquivo) return
    if (arquivo.size > DOC_CLIENTE_TAMANHO_MAX) { toast.error('O arquivo passa de 4 MB.'); return }
    setOcupado(tipo)
    const fd = new FormData()
    fd.set('veiculoId', veiculoId)
    fd.set('tipo', tipo)
    fd.set('arquivo', arquivo)
    const res = await enviarDocClienteAction(fd).catch(() => ({ error: 'Falha de conexão ao enviar.', docs: undefined }))
    setOcupado(null)
    const entrada = entradas.current[tipo]
    if (entrada) entrada.value = ''
    if (res.error) { toast.error(res.error); return }
    setDocs(res.docs ?? [])
    toast.success('Documento enviado. O cliente já pode ver na Área do Cliente.')
  }

  async function confirmarRemocao() {
    if (!remover) return
    const tipo = remover
    setRemover(null)
    setOcupado(tipo)
    const res = await removerDocClienteAction(veiculoId, tipo).catch(() => ({ error: 'Falha de conexão.', docs: undefined }))
    setOcupado(null)
    if (res.error) { toast.error(res.error); return }
    setDocs(res.docs ?? [])
    toast.success('Documento removido.')
  }

  const nomeRemover = TIPOS_DOC_CLIENTE.find(({ id }) => id === remover)?.label

  return (
    <section className="mt-8" aria-label="Documentos do comprador">
      <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-neutral-400">Documentos para o cliente</h3>
      <p className="mb-3 text-xs text-neutral-500">
        Ficam disponíveis na Área do Cliente do comprador (pelo CPF acima). PDF ou imagem, até 4 MB.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {TIPOS_DOC_CLIENTE.map(({ id, label }) => {
          const atual = docs?.find(({ tipo }) => tipo === id)
          const entradaId = `doc-cliente-${id}`
          return (
            <li key={id} className="rounded-xl border border-neutral-200 p-3">
              <label htmlFor={entradaId} className="text-sm font-semibold text-neutral-800">{label}</label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {docs === null ? (
                  <IconLoader2 size={16} className="animate-spin text-neutral-400" aria-label="Carregando" />
                ) : atual ? (
                  <a href={`/api/veiculos/${veiculoId}/docs-cliente/${id}`} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
                    <IconFileText size={15} aria-hidden /> Ver arquivo enviado
                  </a>
                ) : (
                  <span className="text-xs text-neutral-500">Nenhum arquivo enviado.</span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <input
                  id={entradaId}
                  ref={(el) => { entradas.current[id] = el }}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
                  className="sr-only"
                  disabled={ocupado !== null}
                  onChange={(e) => enviar(id, e.target.files?.[0])}
                />
                <button
                  type="button"
                  disabled={ocupado !== null}
                  onClick={() => entradas.current[id]?.click()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-neutral-100 px-3 py-1.5 text-xs font-bold text-neutral-700 hover:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50"
                >
                  {ocupado === id ? <IconLoader2 size={14} className="animate-spin" aria-hidden /> : <IconUpload size={14} aria-hidden />}
                  {atual ? 'Trocar arquivo' : 'Enviar arquivo'}
                </button>
                {atual && (
                  <button
                    type="button"
                    disabled={ocupado !== null}
                    onClick={() => setRemover(id)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:opacity-50"
                  >
                    <IconTrash size={14} aria-hidden /> Remover
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      <ConfirmDialog
        open={remover !== null}
        onClose={() => setRemover(null)}
        onConfirm={confirmarRemocao}
        title={`Remover ${nomeRemover ?? 'documento'}?`}
        description="O cliente deixará de ver este documento na Área do Cliente."
        confirmLabel="Remover"
        cancelLabel="Cancelar"
        tone="danger"
      />
    </section>
  )
}
