'use client'

import { useEffect, useState } from 'react'
import { Modal } from './Modal'
import { ConfirmDialog } from './ConfirmDialog'
import { Button } from './Button'

/**
 * Substitutos dos `confirm()` / `prompt()` nativos do navegador (proibidos no site).
 * Monte `<DialogosGlobais />` uma vez no layout raiz e chame `confirmar()` / `mostrarTexto()`
 * de qualquer client component — ambos retornam Promise.
 */

export interface OpcoesConfirmar {
  titulo?: string
  descricao?: string
  confirmar?: string
  cancelar?: string
  /** 'danger' pinta o botão de confirmação de vermelho. */
  tom?: 'primary' | 'danger'
}

type PedidoConfirmar = OpcoesConfirmar & { resolver: (ok: boolean) => void }
type PedidoTexto = { titulo: string; texto: string; resolver: () => void }

let ouvirConfirmar: ((p: PedidoConfirmar) => void) | null = null
let ouvirTexto: ((p: PedidoTexto) => void) | null = null

/** Abre um modal de confirmação. Resolve `true` ao confirmar e `false` ao cancelar/fechar. */
export function confirmar(mensagem: string | OpcoesConfirmar): Promise<boolean> {
  const opcoes: OpcoesConfirmar = typeof mensagem === 'string' ? { descricao: mensagem } : mensagem
  return new Promise(resolve => {
    if (!ouvirConfirmar) return resolve(false)
    ouvirConfirmar({ ...opcoes, resolver: resolve })
  })
}

/** Mostra um texto (ex.: link) num modal com campo selecionável, para o usuário copiar. */
export function mostrarTexto(titulo: string, texto: string): Promise<void> {
  return new Promise(resolve => {
    if (!ouvirTexto) return resolve()
    ouvirTexto({ titulo, texto, resolver: resolve })
  })
}

export default function DialogosGlobais() {
  const [conf, setConf] = useState<PedidoConfirmar | null>(null)
  const [txt, setTxt] = useState<PedidoTexto | null>(null)

  useEffect(() => {
    ouvirConfirmar = p => setConf(atual => { atual?.resolver(false); return p })
    ouvirTexto = p => setTxt(atual => { atual?.resolver(); return p })
    return () => { ouvirConfirmar = null; ouvirTexto = null }
  }, [])

  function fecharConf(ok: boolean) {
    conf?.resolver(ok)
    setConf(null)
  }
  function fecharTxt() {
    txt?.resolver()
    setTxt(null)
  }

  return (
    <>
      <ConfirmDialog
        open={!!conf}
        onClose={() => fecharConf(false)}
        onConfirm={() => fecharConf(true)}
        title={conf?.titulo ?? 'Confirmar ação'}
        description={conf?.descricao}
        confirmLabel={conf?.confirmar ?? 'Confirmar'}
        cancelLabel={conf?.cancelar ?? 'Cancelar'}
        tone={conf?.tom ?? 'primary'}
      />
      <Modal open={!!txt} onClose={fecharTxt} title={txt?.titulo} size="sm">
        <label className="mt-2 block text-sm">
          <span className="mb-1 block font-medium">Link</span>
          <input
            readOnly
            autoFocus
            value={txt?.texto ?? ''}
            placeholder="https://..."
            onFocus={e => e.currentTarget.select()}
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus-visible:ring-2 focus-visible:ring-sky-500 adobe-dark:border-adobe-border adobe-dark:bg-adobe-bg-2 adobe-dark:text-adobe-text-hi neon-theme:border-line neon-theme:bg-bg-2 neon-theme:text-text-hi"
          />
        </label>
        <div className="mt-6 flex justify-end">
          <Button variant="liberty" onClick={fecharTxt}>Fechar</Button>
        </div>
      </Modal>
    </>
  )
}
