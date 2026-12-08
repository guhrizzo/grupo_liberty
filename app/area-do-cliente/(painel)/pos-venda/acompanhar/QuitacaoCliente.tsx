import { IconFileDownload, IconReceipt } from '@tabler/icons-react'
import { formatCurrency, formatDate } from '@/utils/format'
import {
  AVALIACOES_QUITACAO, economiaCentavos, melhorProposta, propostaVencida, serieEvolucao, ultimaProposta, valorReferencia,
} from '@/utils/pos-venda/acompanhamento-modelo'
import { hojePosVenda } from '@/utils/pos-venda/modelo'
import type { acompanhamentoDoCliente } from '@/utils/pos-venda/acompanhamento'

type Dados = NonNullable<Awaited<ReturnType<typeof acompanhamentoDoCliente>>>
const reais = (centavos: number) => formatCurrency(centavos / 100)
const card = 'rounded-xl border border-[var(--portal-divisor)] bg-[var(--portal-campo)] p-5'
const corAvaliacao = {
  bom: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500',
  ainda_nao: 'border-amber-500/50 bg-amber-500/10 text-amber-500',
  aguardar: 'border-red-500/50 bg-red-500/10 text-red-500',
} as const

function Grafico({ pontos }: { pontos: { id: string; data: string; valorCentavos: number }[] }) {
  if (pontos.length < 2) return <p className="text-sm text-[var(--portal-secundario)]">O gráfico aparece a partir da segunda proposta registrada.</p>
  const L = 640, A = 220, mx = 56, my = 28
  const valores = pontos.map((p) => p.valorCentavos)
  const min = Math.min(...valores), max = Math.max(...valores)
  const faixa = max - min || 1
  const x = (i: number) => mx + (i * (L - mx - 16)) / (pontos.length - 1)
  const y = (v: number) => my + ((max - v) * (A - my * 2)) / faixa
  const linha = pontos.map((p, i) => `${x(i)},${y(p.valorCentavos)}`).join(' ')
  const resumo = pontos.map((p) => `${formatDate(p.data)}: ${reais(p.valorCentavos)}`).join('; ')
  return (
    <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Evolução das propostas de quitação. ${resumo}`} className="h-auto w-full">
      {[max, min].map((v) => (
        <g key={v}>
          <line x1={mx} x2={L - 16} y1={y(v)} y2={y(v)} stroke="var(--portal-divisor)" strokeDasharray="4 4" />
          <text x={mx - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--portal-secundario)">{Math.round(v / 100).toLocaleString('pt-BR')}</text>
        </g>
      ))}
      <polyline points={linha} fill="none" stroke="var(--portal-link)" strokeWidth="2.5" strokeLinejoin="round" />
      {pontos.map((p, i) => (
        <g key={p.id}>
          <circle cx={x(i)} cy={y(p.valorCentavos)} r="4.5" fill="var(--portal-link)" />
          <text x={x(i)} y={A - 6} textAnchor="middle" fontSize="11" fill="var(--portal-secundario)">{formatDate(p.data).slice(0, 5)}</text>
        </g>
      ))}
    </svg>
  )
}

export default function QuitacaoCliente({ dados }: { dados: Dados }) {
  const { negociacoes, quitacao } = dados
  const hoje = hojePosVenda()
  const melhor = melhorProposta(negociacoes)
  const ultima = ultimaProposta(negociacoes)
  const inicial = valorReferencia(quitacao, negociacoes)
  const economia = economiaCentavos(inicial, melhor?.valorCentavos ?? null)
  const instituicao = melhor?.instituicao || quitacao?.instituicao

  return (
    <section aria-labelledby="quitacao-titulo" className="space-y-5">
      <h2 id="quitacao-titulo" className="flex items-center gap-2 text-2xl font-bold tracking-tight">
        <IconReceipt aria-hidden size={26} className="text-[var(--portal-link)]" /> Pacote Quitação
      </h2>
      <p className="-mt-3 text-[var(--portal-secundario)]">{dados.veiculo}{dados.placa && ` · ${dados.placa}`}</p>

      <div className={quitacao?.projecao ? 'grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]' : ''}>
      {quitacao?.projecao && (
        <div className={`${card} space-y-3`}>
          <h3 className="text-lg font-semibold">Estimativa de quitação</h3>
          <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
            É uma <strong>estimativa</strong>, não uma promessa de redução. As condições dependem da instituição financeira e podem mudar.
          </p>
          <dl className="space-y-3 text-sm">
            <div><dt className="text-[var(--portal-secundario)]">Valor atual para quitação</dt><dd className="text-lg font-semibold">{melhor ? reais(melhor.valorCentavos) : 'Sem proposta'}</dd></div>
            <div><dt className="text-[var(--portal-secundario)]">Faixa estimada futura</dt><dd className="text-lg font-semibold">{reais(quitacao.projecao.minCentavos)} a {reais(quitacao.projecao.maxCentavos)}</dd></div>
            <div><dt className="text-[var(--portal-secundario)]">Período estimado</dt><dd className="text-lg font-semibold">{quitacao.projecao.periodo}</dd></div>
          </dl>
          {quitacao.projecao.comentario && <p className="text-sm">{quitacao.projecao.comentario}</p>}
          <p className="text-xs text-[var(--portal-secundario)]">Atualizada em {formatDate(quitacao.projecao.atualizadoEm)}</p>
        </div>
      )}
      {melhor ? (
        <div className="rounded-2xl border border-[var(--portal-link)]/40 bg-[var(--portal-campo)] p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--portal-secundario)]">Melhor valor para quitação até agora</p>
          <p className="mt-1 text-5xl font-bold tracking-tight">{reais(melhor.valorCentavos)}</p>
          <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="text-[var(--portal-secundario)]">Negociada em</dt><dd className="font-semibold">{formatDate(melhor.data)}</dd></div>
            <div><dt className="text-[var(--portal-secundario)]">Instituição financeira</dt><dd className="font-semibold">{instituicao || 'Não informada'}</dd></div>
            <div>
              <dt className="text-[var(--portal-secundario)]">Validade da proposta</dt>
              <dd className="font-semibold">{melhor.validade ? `${formatDate(melhor.validade)}${propostaVencida(melhor.validade, hoje) ? ' (vencida)' : ''}` : 'Não informada'}</dd>
            </div>
            <div><dt className="text-[var(--portal-secundario)]">Valor inicial de referência</dt><dd className="font-semibold">{inicial ? reais(inicial) : 'Não informado'}</dd></div>
          </dl>
          {economia > 0 && <p className="mt-4 inline-block rounded-lg bg-emerald-500/15 px-3 py-2 text-sm font-semibold text-emerald-500">Redução obtida: {reais(economia)}</p>}
        </div>
      ) : (
        <p className={card}>A Liberty ainda não registrou propostas de quitação. Assim que houver a primeira negociação com o banco, ela aparece aqui.</p>
      )}
      </div>
      {quitacao?.avaliacao && (
        <div className={`rounded-xl border p-5 ${corAvaliacao[quitacao.avaliacao.nivel]}`}>
          <p className="text-xs font-semibold uppercase tracking-wide opacity-80">Melhor hora para quitar</p>
          <p className="mt-1 text-2xl font-bold">{AVALIACOES_QUITACAO[quitacao.avaliacao.nivel].rotulo}</p>
          <div className="mt-2 space-y-2 text-sm text-[var(--portal-texto,inherit)]">
            <p>{AVALIACOES_QUITACAO[quitacao.avaliacao.nivel].texto}</p>
            <p><strong>Justificativa:</strong> {quitacao.avaliacao.justificativa}</p>
            {quitacao.avaliacao.observacao && <p className="italic">“{quitacao.avaliacao.observacao}”</p>}
            <p className="text-xs opacity-70">Atualizada em {formatDate(quitacao.avaliacao.atualizadoEm)}</p>
          </div>
        </div>
      )}

      {negociacoes.length > 0 && (
        <div className={`${card} space-y-4`}>
          <h3 className="text-lg font-semibold">Evolução das propostas</h3>
          <Grafico pontos={serieEvolucao(negociacoes)} />
          <ol className="divide-y divide-[var(--portal-divisor)]">
            {negociacoes.map((n) => (
              <li key={n.id} className="space-y-1 py-3 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold">{formatDate(n.data)} · {reais(n.valorCentavos)}</span>
                  <span className="text-[var(--portal-secundario)]">
                    {n.instituicao}{n.validade && ` · válida até ${formatDate(n.validade)}${propostaVencida(n.validade, hoje) ? ' (vencida)' : ''}`}
                    {n.id === ultima?.id && ' · mais recente'}
                  </span>
                </div>
                {n.responsavel && <p className="text-[var(--portal-secundario)]">Negociado por {n.responsavel}</p>}
                {n.observacoes && <p className="whitespace-pre-wrap break-words">{n.observacoes}</p>}
                {n.anexo && (
                  <a href={`/area-do-cliente/pos-venda/anexos/${dados.id}/neg/${n.id}`} className="inline-flex items-center gap-2 font-semibold text-[var(--portal-link)] hover:underline">
                    <IconFileDownload aria-hidden size={18} /> Baixar {n.anexo.nome || 'comprovante'}
                  </a>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

    </section>
  )
}
