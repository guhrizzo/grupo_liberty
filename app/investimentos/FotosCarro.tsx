'use client'

import { useRef } from 'react'
import { IconCar, IconPhoto, IconX } from '@tabler/icons-react'

/** Foto de capa do carro; clicar nela (ou em "Ver todas as fotos") abre a galeria com todas. */
export default function FotosCarro({ nome, fotos }: { nome: string; fotos: string[] }) {
  const galeria = useRef<HTMLDialogElement>(null)
  const abrir = () => galeria.current?.showModal()

  return (
    <>
      <div className="relative aspect-16/10 overflow-hidden bg-neutral-100">
        {fotos[0] ? (
          <button type="button" onClick={abrir} aria-haspopup="dialog" aria-label={`Ver fotos de ${nome}`}
            className="block h-full w-full cursor-zoom-in focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-liberty">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fotos[0]} alt={nome} className="h-full w-full object-cover" />
          </button>
        ) : (
          <div className="flex h-full items-center justify-center text-neutral-400"><IconCar size={36} aria-hidden /></div>
        )}
        {fotos.length > 1 && (
          <button type="button" onClick={abrir} aria-haspopup="dialog"
            className="absolute bottom-3 right-3 inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-neutral-900/80 px-2.5 py-1.5 text-xs font-bold text-white backdrop-blur-sm hover:bg-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            <IconPhoto size={15} aria-hidden /> Ver todas as fotos ({fotos.length})
          </button>
        )}
      </div>

      {fotos.length > 0 && (
        <dialog ref={galeria} aria-label={`Fotos de ${nome}`}
          onClick={(e) => { if (e.target === galeria.current) galeria.current?.close() }}
          className="m-auto w-[min(60rem,calc(100vw-2rem))] rounded-2xl border border-neutral-200 bg-white p-0 text-neutral-900 backdrop:bg-black/70 adobe-dark:border-adobe-line adobe-dark:bg-adobe-bg-2 adobe-dark:text-adobe-text-hi">
          <div className="max-h-[90vh] space-y-4 overflow-y-auto p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-bold">{nome} <span className="text-sm font-normal text-neutral-500">· {fotos.length} {fotos.length === 1 ? 'foto' : 'fotos'}</span></h3>
              <button type="button" autoFocus aria-label="Fechar fotos" onClick={() => galeria.current?.close()}
                className="cursor-pointer rounded-lg p-1.5 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-liberty adobe-dark:hover:bg-adobe-bg-3">
                <IconX size={18} aria-hidden />
              </button>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {fotos.map((url, i) => (
                <li key={url}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`${nome}, foto ${i + 1} de ${fotos.length}`} loading="lazy" className="aspect-4/3 w-full rounded-lg object-cover" />
                </li>
              ))}
            </ul>
          </div>
        </dialog>
      )}
    </>
  )
}
