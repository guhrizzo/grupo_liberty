/** Desenho ilustrativo de um mapa de rastreamento: ruas, quarteirões e trajeto inventados, só para mostrar a ideia. */
const quarteiroes = [
  [30, 30, 150, 90], [200, 30, 130, 90], [380, 30, 170, 90], [600, 30, 170, 90],
  [30, 170, 150, 100], [200, 170, 130, 100], [380, 170, 170, 100], [600, 170, 170, 100],
  [30, 320, 150, 90], [200, 320, 130, 90], [380, 320, 170, 90], [600, 320, 170, 90],
] as const

export default function MapaIlustrativo() {
  return (
    <svg viewBox="0 0 800 440" role="img" aria-label="Ilustração de um mapa com o trajeto e a posição atual do veículo" className="h-auto w-full rounded-2xl border border-[var(--portal-divisor)]">
      <rect width="800" height="440" fill="#e8edf3" />
      {/* parque e rio */}
      <rect x="205" y="175" width="120" height="90" rx="18" fill="#cfe8cf" />
      <path d="M0 410 C150 380 250 440 420 405 S700 370 800 395 L800 440 L0 440 Z" fill="#bcd7ee" />
      {quarteiroes.map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} rx="10" fill={i === 5 ? '#cfe8cf' : '#f6f8fb'} stroke="#d5dce6" />
      ))}
      {/* ruas */}
      {[[0, 145, 800, 145], [0, 295, 800, 295], [190, 0, 190, 440], [365, 0, 365, 440], [575, 0, 575, 440]].map(([x1, y1, x2, y2], i) => (
        <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffffff" strokeWidth="26" />
      ))}
      <line x1="0" y1="145" x2="800" y2="145" stroke="#f5c9a3" strokeWidth="3" strokeDasharray="14 12" />
      <line x1="365" y1="0" x2="365" y2="440" stroke="#f5c9a3" strokeWidth="3" strokeDasharray="14 12" />
      <g fontFamily="system-ui, sans-serif" fontSize="12" fontWeight="600" fill="#6b7a90">
        <text x="30" y="141">Av. Exemplo</text>
        <text x="620" y="291">Rua das Flores</text>
        <text transform="translate(361 90) rotate(-90)">Rua do Mapa</text>
        <text x="215" y="226">Parque</text>
      </g>
      {/* trajeto */}
      <path d="M60 295 L190 295 L190 145 L365 145 L365 295 L575 295 L575 145 L700 145" fill="none" stroke="#2563eb" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
      <circle cx="60" cy="295" r="9" fill="#fff" stroke="#2563eb" strokeWidth="4" />
      {/* veículo */}
      <circle cx="700" cy="145" r="26" fill="#ef4444" opacity="0.25" className="motion-reduce:hidden">
        <animate attributeName="r" values="14;34;14" dur="2.4s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.4;0;0.4" dur="2.4s" repeatCount="indefinite" />
      </circle>
      <circle cx="700" cy="145" r="14" fill="#ef4444" stroke="#fff" strokeWidth="5" />
      <g transform="translate(560 60)">
        <rect width="170" height="44" rx="10" fill="#101a2c" opacity="0.92" />
        <text x="14" y="19" fontFamily="system-ui, sans-serif" fontSize="12" fontWeight="700" fill="#fff">Seu veículo</text>
        <text x="14" y="35" fontFamily="system-ui, sans-serif" fontSize="11" fill="#b8c4d6">Atualizado agora</text>
      </g>
    </svg>
  )
}
