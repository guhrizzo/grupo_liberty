import { IconFileDownload, IconShieldCheck } from '@tabler/icons-react'
import { formatDate, formatDateTime } from '@/utils/format'
import { RISCOS, SITUACOES_MOVIMENTACAO, TIPOS_MOVIMENTACAO, type SituacaoMovimentacao } from '@/utils/pos-venda/acompanhamento-modelo'
import type { acompanhamentoDoCliente } from '@/utils/pos-venda/acompanhamento'

type Dados = NonNullable<Awaited<ReturnType<typeof acompanhamentoDoCliente>>>

const corRisco = {
  baixo: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500',
  medio: 'border-amber-500/50 bg-amber-500/10 text-amber-500',
  alto: 'border-red-500/50 bg-red-500/10 text-red-500',
} as const
const corNivel: Record<SituacaoMovimentacao, string> = {
  informativo: 'bg-emerald-500/15 text-emerald-500',
  atencao: 'bg-amber-500/15 text-amber-500',
  critico: 'bg-red-500/15 text-red-500',
}
const relevanciaRotulo: Record<string, string> = { baixa: 'Baixa', media: 'Média', alta: 'Alta' }
const card = 'rounded-xl border border-[var(--portal-divisor)] bg-[var(--portal-campo)] p-5'

export default function SegurancaCliente({ dados }: { dados: Dados }) {
  const { monitoramento: m, movimentacoes } = dados
  return (
    <section aria-labelledby="seguranca-titulo" className="space-y-5">
      <h2 id="seguranca-titulo" className="flex items-center gap-2 text-2xl font-bold tracking-tight">
        <IconShieldCheck aria-hidden size={26} className="text-[var(--portal-link)]" /> Pacote Segurança
      </h2>

      <div className="space-y-3">
        <h3 className="text-lg font-semibold">Histórico de movimentações</h3>
        {movimentacoes.length === 0 ? (
          <p className={card}>Nenhuma movimentação registrada até agora.</p>
        ) : (
          <ol className="space-y-3 border-l-2 border-[var(--portal-divisor)] pl-4">
            {movimentacoes.map((mov) => {
              const nivel = (mov.nivel in SITUACOES_MOVIMENTACAO ? mov.nivel : 'informativo') as SituacaoMovimentacao
              const tipo = TIPOS_MOVIMENTACAO.find((t) => t.id === mov.tipo)?.nome ?? 'Atualização'
              return (
                <li key={mov.id}>
                  <details className={`${card} group`}>
                    <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                      <span>
                        <span className="block text-xs text-[var(--portal-secundario)]">{formatDateTime(mov.em)}</span>
                        <span className="font-semibold">{tipo}</span>
                      </span>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${corNivel[nivel]}`}>{SITUACOES_MOVIMENTACAO[nivel]}</span>
                    </summary>
                    <div className="mt-4 space-y-3 border-t border-[var(--portal-divisor)] pt-4 text-sm">
                      <p className="whitespace-pre-wrap break-words">{mov.texto}</p>
                      <dl className="grid gap-3 sm:grid-cols-2">
                        {mov.fonte && <div><dt className="text-[var(--portal-secundario)]">Fonte da informação</dt><dd className="font-medium">{mov.fonte}</dd></div>}
                        {mov.relevancia && <div><dt className="text-[var(--portal-secundario)]">Relevância</dt><dd className="font-medium">{relevanciaRotulo[mov.relevancia] ?? mov.relevancia}</dd></div>}
                        {mov.status && <div><dt className="text-[var(--portal-secundario)]">Situação da ocorrência</dt><dd className="font-medium">{mov.status}</dd></div>}
                        {mov.responsavel && <div><dt className="text-[var(--portal-secundario)]">Responsável</dt><dd className="font-medium">{mov.responsavel}</dd></div>}
                      </dl>
                      {mov.providencia && <p><strong>Providência da Liberty:</strong> {mov.providencia}</p>}
                      {mov.revisoes.length > 0 && <p className="text-xs text-[var(--portal-secundario)]">Atualizado {mov.revisoes.length} {mov.revisoes.length === 1 ? 'vez' : 'vezes'}; última em {formatDateTime(mov.revisoes.at(-1)!.em)}.</p>}
                      {mov.anexo && (
                        <a href={`/area-do-cliente/pos-venda/anexos/${dados.id}/mov/${mov.id}`} className="inline-flex items-center gap-2 font-semibold text-[var(--portal-link)] hover:underline">
                          <IconFileDownload aria-hidden size={18} /> Baixar {mov.anexo.nome || 'documento'}
                        </a>
                      )}
                    </div>
                  </details>
                </li>
              )
            })}
          </ol>
        )}
      </div>

      {m ? (
        <div className={`rounded-2xl border p-6 ${corRisco[m.risco]}`}>
          <p className="text-xs font-semibold uppercase tracking-wide opacity-80">Risco atual</p>
          <p className="mt-1 text-4xl font-bold">{RISCOS[m.risco].rotulo}</p>
          <p className="mt-2 text-sm text-[var(--portal-texto,inherit)]">{RISCOS[m.risco].texto}</p>
          <p className="mt-3 text-sm text-[var(--portal-texto,inherit)]"><strong>Justificativa:</strong> {m.justificativa}</p>
          <dl className="mt-4 grid gap-3 text-sm text-[var(--portal-texto,inherit)] sm:grid-cols-3">
            <div><dt className="opacity-70">Última consulta</dt><dd className="font-semibold">{m.ultimaConsulta ? formatDateTime(m.ultimaConsulta) : 'Não informada'}</dd></div>
            <div><dt className="opacity-70">Próxima verificação</dt><dd className="font-semibold">{m.proximaVerificacao ? formatDate(m.proximaVerificacao) : 'Não programada'}</dd></div>
            <div><dt className="opacity-70">Situação do monitoramento</dt><dd className="font-semibold">{m.situacao || 'Em acompanhamento'}</dd></div>
          </dl>
        </div>
      ) : (
        <p className={card}>A equipe da Liberty ainda não publicou a classificação de risco do seu veículo. Assim que houver a primeira análise, ela aparece aqui.</p>
      )}
    </section>
  )
}
