'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import CompartilharCarro from '@/app/components/investimentos/CompartilharCarro'
import { IconX } from '@tabler/icons-react'
import { formatDate } from '@/utils/format'
import { centavosInvestimento, formatarCentavosInvestimento as moeda } from '@/utils/investimentos/modelo'
import { descricaoResgate, formatarPercentual, linkDoCarro, retornoDoAporte, RESGATES, SITUACOES_APORTE, type Resgate } from '@/utils/investimentos/carros-modelo'
import type { carregarCarrosCliente } from '@/utils/investimentos/carros'
import { cancelarAporte, conferirAporte, investirEmCarro } from './actions'
import { confirmar } from '@/app/components/ui/DialogosGlobais'

type Dados = NonNullable<Awaited<ReturnType<typeof carregarCarrosCliente>>>
type Carro = Dados['carros'][number]
const card = 'rounded-xl border border-[var(--portal-divisor)] bg-[var(--portal-campo)] p-5'
const botao = 'inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-link)] disabled:cursor-not-allowed disabled:opacity-55'
const primario = `${botao} bg-[var(--portal-acao)] text-[var(--portal-acao-texto)] hover:bg-[var(--portal-acao-hover)]`
const secundario = `${botao} border border-[var(--portal-borda)] hover:bg-[var(--portal-selecao)]`

export default function CarrosInvestimento({ carros, aportes, rodada, urlBase, destaque }: Dados & { urlBase: string; destaque?: string }) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const galeria = useRef<HTMLDialogElement>(null)
  const [fotosAbertas, setFotosAbertas] = useState<Carro>()
  const [carro, setCarro] = useState<Carro | undefined>(() => carros.find((c) => c.id === destaque && c.faltaCentavos > 0))
  const [valor, setValor] = useState('')
  const [resgate, setResgate] = useState<Resgate>('d30')
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean }>()
  const [pendente, iniciar] = useTransition()

  function executar(acao: () => Promise<{ erro?: string; url?: string }>, sucesso: string) {
    setMensagem(undefined)
    iniciar(async () => {
      try {
        const r = await acao()
        if (r.url) { window.location.assign(r.url); return }
        setMensagem({ texto: r.erro ?? sucesso, erro: !!r.erro })
      } catch { setMensagem({ texto: 'Não foi possível concluir. Tente novamente.', erro: true }) }
    })
  }

  const abrir = (c: Carro) => { setCarro(c); setValor(''); setResgate('d30'); dialogo.current?.showModal() }
  // Link compartilhado: rola até o carro e já abre a tela de investir.
  useEffect(() => {
    if (!carro) return
    document.getElementById(`carro-${carro.id}`)?.scrollIntoView({ block: 'center' })
    dialogo.current?.showModal()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const centavos = centavosInvestimento(valor.trim())
  const taxa = carro?.taxas[rodada][resgate] ?? 0
  const valido = !!carro && !!centavos && centavos > 0 && centavos <= carro.faltaCentavos && (centavos >= carro.minimoCentavos || centavos === carro.faltaCentavos)

  return (
    <section className="space-y-4" aria-labelledby="carros-investimento">
      <div>
        <h2 id="carros-investimento" className="text-xl font-semibold">Invista em um carro</h2>
        <p className="mt-1 text-sm text-[var(--portal-secundario)]">Escolha o carro, defina quanto quer investir e como prefere resgatar: em 30 dias ou quando o carro for vendido.</p>
      </div>
      {mensagem && <p role={mensagem.erro ? 'alert' : 'status'} className={`text-sm ${mensagem.erro ? 'text-[var(--portal-erro)]' : 'text-[var(--portal-link)]'}`}>{mensagem.texto}</p>}
      {carros.length === 0 ? <p className={card}>Nenhum carro aberto para investimento no momento.</p> : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {carros.map((c) => (
            <li key={c.id} id={`carro-${c.id}`} className={`${card} flex flex-col gap-3 !p-0 overflow-hidden ${c.id === destaque ? 'ring-2 ring-[var(--portal-link)]' : ''}`}>
              {c.foto ? <img src={c.foto} alt={c.nome} className="aspect-[16/10] w-full object-cover" /> : <div className="aspect-[16/10] bg-[var(--portal-selecao)]" />}
              <div className="flex grow flex-col gap-3 p-5 pt-2">
                <div>
                  <h3 className="text-lg font-semibold">{c.nome}</h3>
                  {c.placa && <p className="text-xs text-[var(--portal-secundario)]">Placa {c.placa}</p>}
                </div>
                <div>
                  <progress className="h-2 w-full" value={Math.min(c.captadoCentavos, c.metaCentavos)} max={c.metaCentavos} aria-label={`Captação de ${c.nome}`} />
                  <p className="mt-1 text-xs text-[var(--portal-secundario)]">{moeda(c.captadoCentavos)} de {moeda(c.metaCentavos)} · faltam {moeda(c.faltaCentavos)}</p>
                </div>
                <p className="text-sm">Rendimento para você: <strong>{formatarPercentual(c.taxas[rodada].d30)}</strong> em 30 dias ou <strong>{formatarPercentual(c.taxas[rodada].venda)}</strong> na venda.</p>
                <p className="text-xs text-[var(--portal-secundario)]">Aporte mínimo {moeda(c.minimoCentavos)}</p>
                <p className="text-sm">Prazo do retorno estimado: <strong>{c.prazoEstimadoDias} dias</strong> <span className="text-xs text-[var(--portal-secundario)]">(estimativa)</span></p>
                <button type="button" disabled={c.faltaCentavos <= 0 || pendente} className={`${primario} mt-auto`} onClick={() => abrir(c)}>{c.faltaCentavos <= 0 ? 'Meta atingida' : 'Investir'}</button>
                {c.fotos.length > 1 && (
                  <button type="button" className={`${secundario} gap-2`} aria-haspopup="dialog" onClick={() => { setFotosAbertas(c); galeria.current?.showModal() }}>
                    Ver fotos ({c.fotos.length})
                  </button>
                )}
                <CompartilharCarro url={linkDoCarro(urlBase, c.id)} nome={c.nome} className={`${secundario} gap-2`} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {aportes.length > 0 && (
        <div className="space-y-3 pt-2">
          <h3 className="text-lg font-semibold">Meus aportes em carros</h3>
          {aportes.map((a) => (
            <article key={a.id} className={`${card} space-y-2 text-sm`}>
              <div className="flex flex-wrap justify-between gap-2">
                <h4 className="font-semibold">{a.carroNome}</h4>
                <span className="font-medium text-[var(--portal-link)]">{SITUACOES_APORTE[a.situacao]}</span>
              </div>
              <p>Aporte <strong>{moeda(a.valorCentavos)}</strong> · {RESGATES[a.resgate].rotulo}{a.taxaBp != null && ` · rendimento ${formatarPercentual(a.taxaBp)}`}</p>
              {a.retornoCentavos != null && (
                <p>{a.situacao === 'pago' ? 'Valor resgatado' : 'Valor a receber'}: <strong>{moeda(a.retornoCentavos)}</strong>
                  {a.situacao === 'ativo' && (a.resgate === 'd30' && a.resgateEm ? ` · previsto até ${formatDate(a.resgateEm)}` : a.carroVendido ? ' · carro vendido, resgate em processamento' : ` · quando o carro for vendido (estimativa de ${a.prazoEstimadoDias} dias)`)}
                </p>
              )}
              {a.pendentePagamento && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={pendente} className={primario} onClick={() => executar(() => conferirAporte(a.id), 'Pagamento conferido.')}>Conferir pagamento</button>
                  <button type="button" disabled={pendente} className={secundario} onClick={async () => { if (await confirmar({ titulo: 'Cancelar aporte', descricao: 'Cancelar este aporte?', confirmar: 'Sim, cancelar', cancelar: 'Voltar', tom: 'danger' })) executar(() => cancelarAporte(a.id), 'Aporte cancelado.') }}>Cancelar aporte</button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <dialog ref={galeria} onClose={() => setFotosAbertas(undefined)} onClick={(e) => { if (e.target === galeria.current) galeria.current?.close() }}
        aria-labelledby="galeria-titulo" className="m-auto w-[min(56rem,calc(100vw-2rem))] rounded-2xl border border-[var(--portal-divisor)] bg-[var(--portal-campo)] p-0 text-[var(--portal-texto,inherit)] backdrop:bg-black/70">
        {fotosAbertas && (
          <div className="max-h-[90vh] space-y-4 overflow-y-auto p-6">
            <div className="flex items-start justify-between gap-3">
              <h3 id="galeria-titulo" className="text-lg font-semibold">Fotos · {fotosAbertas.nome}</h3>
              <button type="button" aria-label="Fechar" className={`${secundario} !min-h-9 !px-2`} onClick={() => galeria.current?.close()}><IconX size={18} aria-hidden /></button>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {fotosAbertas.fotos.map((url, i) => (
                <li key={url}><img src={url} alt={`${fotosAbertas.nome}, foto ${i + 1}`} loading="lazy" className="aspect-[4/3] w-full rounded-lg object-cover" /></li>
              ))}
            </ul>
          </div>
        )}
      </dialog>
      <dialog ref={dialogo} onClose={() => setCarro(undefined)} onClick={(e) => { if (e.target === dialogo.current) dialogo.current?.close() }}
        aria-labelledby="investir-titulo" className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-2xl border border-[var(--portal-divisor)] bg-[var(--portal-campo)] p-0 text-[var(--portal-texto,inherit)] backdrop:bg-black/60">
        {carro && (
          <form method="post" className="max-h-[85vh] space-y-4 overflow-y-auto p-7" onSubmit={(e) => {
            e.preventDefault()
            if (!valido) return
            dialogo.current?.close()
            executar(() => investirEmCarro(carro.id, valor, resgate), 'Redirecionando para o pagamento…')
          }}>
            <div className="flex items-start justify-between gap-3">
              <h3 id="investir-titulo" className="text-lg font-semibold">Investir em {carro.nome}</h3>
              <button type="button" aria-label="Fechar" className={`${secundario} !min-h-9 !px-2`} onClick={() => dialogo.current?.close()}><IconX size={18} aria-hidden /></button>
            </div>
            <label className="block text-sm font-medium">Quanto você quer investir (R$)
              <input name="valor" required inputMode="decimal" autoComplete="off" placeholder="Ex.: 5.000,00" value={valor} onChange={(e) => setValor(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--portal-borda)] bg-transparent px-3 py-2.5 text-base font-normal focus-visible:outline-2 focus-visible:outline-[var(--portal-link)]" />
              <span className="mt-1 block text-xs font-normal text-[var(--portal-secundario)]">Mínimo {moeda(carro.minimoCentavos)} · máximo {moeda(carro.faltaCentavos)}</span>
            </label>
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-semibold">Quando você quer resgatar?</legend>
              {(Object.keys(RESGATES) as Resgate[]).map((r) => (
                <label key={r} className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--portal-divisor)] p-3 text-sm has-[:checked]:border-[var(--portal-link)]">
                  <input type="radio" name="resgate" className="mt-1" checked={resgate === r} onChange={() => setResgate(r)} />
                  <span className="grow"><strong>{RESGATES[r].rotulo}</strong> · {formatarPercentual(carro.taxas[rodada][r])}<br /><span className="text-[var(--portal-secundario)]">{descricaoResgate(r, carro.prazoEstimadoDias)}</span></span>
                </label>
              ))}
            </fieldset>
            {valido && centavos && (
              <p className="rounded-lg bg-[color-mix(in_srgb,var(--portal-link)_10%,transparent)] p-3 text-sm">Você investe <strong>{moeda(centavos)}</strong> e recebe <strong>{moeda(retornoDoAporte(centavos, taxa))}</strong> ({formatarPercentual(taxa)}).</p>
            )}
            <p className="text-xs text-[var(--portal-secundario)]">O pagamento é feito no ambiente seguro do Mercado Pago. O rendimento é o definido pela Liberty para este carro e confirmado quando o pagamento é aprovado. O resgate é pago pela equipe Liberty.</p>
            <button type="submit" disabled={!valido || pendente} className={`${primario} w-full`}>Ir para o pagamento</button>
          </form>
        )}
      </dialog>
    </section>
  )
}
