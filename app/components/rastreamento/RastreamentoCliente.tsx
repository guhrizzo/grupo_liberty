'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { IconMapPin } from '@tabler/icons-react'
import { formatarEvento } from '@/utils/autocarsat/formatar'
import MapaIlustrativo from './MapaIlustrativo'
import type { PontoTrajeto } from './MapaTrajeto'

const MapaTrajeto = dynamic(() => import('./MapaTrajeto'), { ssr: false, loading: () => <div className="h-[420px] animate-pulse rounded-2xl bg-[var(--portal-campo)]" /> })

type Posicao = { id: string; data: string; local: string; latitude: number; longitude: number }

export default function RastreamentoCliente({ posicoes, veiculo, somenteDemo = false }: { posicoes: Posicao[]; veiculo: string; somenteDemo?: boolean }) {
  const [demo, setDemo] = useState(somenteDemo)
  const reais = useMemo<PontoTrajeto[]>(() => [...posicoes].reverse().map((p) => ({
    lat: p.latitude, lng: p.longitude, data: formatarEvento(p.data).texto, local: p.local,
  })), [posicoes])
  const pontos = reais
  const ultima = reais.at(-1)

  return (
    <section className="space-y-4" aria-label="Localização do veículo">
      {demo && (
        <p role="status" className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm font-semibold">
          DEMONSTRAÇÃO · desenho ilustrativo, sem relação com o seu veículo.
        </p>
      )}
      {demo ? <MapaIlustrativo /> : pontos.length > 0 ? <MapaTrajeto pontos={pontos} rotulo={veiculo} /> : (
        <p className="rounded-xl border border-[var(--portal-divisor)] p-5">Ainda não há uma posição válida para este veículo. O mapa aparece assim que o rastreador enviar a primeira localização.</p>
      )}
      {!demo && ultima && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-[var(--portal-secundario)]">
          <IconMapPin aria-hidden size={16} /> Última posição: {ultima.data}{ultima.local && ` · ${ultima.local}`}
        </p>
      )}
      {!somenteDemo && <button type="button" onClick={() => setDemo((v) => !v)}
        className="cursor-pointer text-sm font-semibold text-[var(--portal-link)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2">
        {demo ? 'Voltar aos dados reais' : 'Ver exemplo de demonstração'}
      </button>}
    </section>
  )
}
