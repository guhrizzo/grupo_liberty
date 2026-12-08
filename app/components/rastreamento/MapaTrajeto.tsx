'use client'

import { useEffect, useRef } from 'react'
import 'leaflet/dist/leaflet.css'

export type PontoTrajeto = { lat: number; lng: number; data: string; local: string }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Mapa de ruas (OpenStreetMap) com a linha do trajeto e o marcador na posição mais recente. `pontos` vem do mais antigo ao mais novo. */
export default function MapaTrajeto({ pontos, rotulo }: { pontos: PontoTrajeto[]; rotulo: string }) {
  const el = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let mapa: import('leaflet').Map | undefined
    let cancelado = false
    ;(async () => {
      const L = (await import('leaflet')).default
      if (cancelado || !el.current || pontos.length === 0) return
      mapa = L.map(el.current, { zoomControl: true, attributionControl: true })
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(mapa)
      const caminho = pontos.map((p) => [p.lat, p.lng] as [number, number])
      if (caminho.length > 1) L.polyline(caminho, { color: '#2563eb', weight: 5, opacity: 0.85 }).addTo(mapa)
      caminho.slice(0, -1).forEach((c) => L.circleMarker(c, { radius: 3, color: '#2563eb', weight: 1, fillColor: '#fff', fillOpacity: 1 }).addTo(mapa!))
      const atual = pontos[pontos.length - 1]
      const icone = L.divIcon({
        className: '',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        html: '<div style="width:30px;height:30px;border-radius:9999px;background:#ef4444;border:4px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.5)"></div>',
      })
      L.marker([atual.lat, atual.lng], { icon: icone, title: rotulo })
        .bindPopup(`<strong>${esc(rotulo)}</strong><br>${esc(atual.data)}<br><small>${esc(atual.local)}</small>`).addTo(mapa)
      if (caminho.length > 1) mapa.fitBounds(L.latLngBounds(caminho), { padding: [40, 40], maxZoom: 17 })
      else mapa.setView(caminho[0], 16)
    })()
    return () => {
      cancelado = true
      mapa?.remove()
    }
  }, [pontos, rotulo])

  return <div ref={el} role="img" aria-label={`Mapa com a localização de ${rotulo}`} className="h-[min(68vh,560px)] w-full overflow-hidden rounded-2xl border border-[var(--portal-divisor)]" />
}
