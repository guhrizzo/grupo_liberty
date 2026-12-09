'use client'

import { useState } from 'react'
import { IconCheck, IconShare3 } from '@tabler/icons-react'
import { mostrarTexto } from '@/app/components/ui/DialogosGlobais'

/** Compartilha só o link do anúncio (sem título nem texto): usa o menu nativo quando existe, senão copia o link. */
export default function CompartilharCarro({ url, className }: { url: string; nome?: string; className?: string }) {
  const [copiado, setCopiado] = useState(false)

  async function compartilhar() {
    const dados = { url }
    try {
      if (typeof navigator.share === 'function' && navigator.canShare?.(dados) !== false) {
        await navigator.share(dados)
        return
      }
    } catch (erro) {
      if (erro instanceof DOMException && erro.name === 'AbortError') return
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch {
      void mostrarTexto('Copie o link', url)
    }
  }

  return (
    <button type="button" onClick={compartilhar} className={className}>
      {copiado ? <IconCheck size={16} aria-hidden /> : <IconShare3 size={16} aria-hidden />}
      <span role="status">{copiado ? 'Link copiado' : 'Compartilhar'}</span>
    </button>
  )
}
