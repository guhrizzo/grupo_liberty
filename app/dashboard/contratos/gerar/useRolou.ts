'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * Detecta se a página já rolou além do ponto onde a marcação (`sentinela`) foi colocada.
 * Coloque o `ref` num elemento vazio logo acima da barra fixa: quando ele sai da tela,
 * `rolou` vira true (a barra está colada no topo).
 */
export function useRolou<T extends HTMLElement = HTMLDivElement>() {
  const sentinela = useRef<T>(null)
  const [rolou, setRolou] = useState(false)

  useEffect(() => {
    const el = sentinela.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setRolou(!e.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return { sentinela, rolou }
}
