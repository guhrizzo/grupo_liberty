'use client'

import { useRef, useState } from 'react'
import { PACOTES, rotuloModalidade, valorDoPacote, type Modalidade, type PacoteId } from '@/utils/pos-venda/pacotes'
import { formatCurrency } from '@/utils/format'
import { demonstracaoQuitacao, demonstracaoSeguranca } from '@/utils/pos-venda/demonstracao'
import RastreamentoCliente from '@/app/components/rastreamento/RastreamentoCliente'
import CheckoutPacote from './CheckoutPacote'
import type { PagamentoCheckout, ResultadoCheckout } from '@/utils/pos-venda/checkout-modelo'
import SegurancaCliente from './acompanhar/SegurancaCliente'
import QuitacaoCliente from './acompanhar/QuitacaoCliente'
import { IconArrowRight, IconCheck, IconEye, IconX, IconMapPin, IconReceipt, IconShieldCheck } from '@tabler/icons-react'

type Pacote = (typeof pacotes)[number]
const pacotes = [
  {
    id: 'seguranca',
    servico: 'juridico',
    curto: 'Monitoramento jurídico e defesa em caso de apreensão.',
    destaques: ['Monitoramento diário judicial', 'Busca e apreensão e RENAJUD', 'Defesa em caso de apreensão'],
    nome: 'Pacote Segurança',
    icone: IconShieldCheck,
    preco: 'R$ 99,00',
    periodo: '/mês',
    resumo: 'Tenha acompanhamento jurídico e monitoramento preventivo da situação do seu veículo.',
    itens: [
      'Monitoramento diário de movimentações judiciais relacionadas ao veículo.',
      'Acompanhamento de possíveis mandados de busca e apreensão.',
      'Monitoramento de restrições judiciais, incluindo RENAJUD.',
      'Acompanhamento da situação jurídica do veículo.',
      'Em caso de apreensão, a defesa judicial está inclusa no pacote, conforme as condições contratuais.',
    ],
    rodape: 'Mais tranquilidade para você e proteção diante de possíveis medidas judiciais.',
  },
  {
    id: 'quitacao',
    servico: 'quitacao',
    curto: 'Negociamos a quitação do seu financiamento com o banco.',
    destaques: ['Saldo devedor levantado por nós', 'Negociação direta com o banco', 'Acompanhamento até a quitação'],
    nome: 'Pacote Quitação',
    icone: IconReceipt,
    preco: 'R$ 897,00',
    periodo: 'à vista ou R$ 87,00/mês',
    resumo: 'Deixe a negociação com o banco por nossa conta. A Liberty Car acompanha o processo e busca as melhores condições possíveis para a quitação do seu financiamento.',
    itens: [
      'Análise documental e das informações do financiamento.',
      'Levantamento do saldo devedor junto à instituição financeira.',
      'Negociação direta com o banco.',
      'Busca por propostas e condições diferenciadas de quitação.',
      'Acompanhamento das tratativas e atualizações sobre o andamento do processo.',
      'Acompanhamento até a conclusão da quitação.',
    ],
    rodape: 'Você acompanha cada etapa do processo, com mais transparência e tranquilidade.',
  },
  {
    id: 'rastreamento',
    servico: 'rastreamento',
    curto: 'Rastreador instalado e localização em tempo real.',
    destaques: ['Instalação do rastreador', 'Localização em tempo real', 'Consulta fácil pelo portal'],
    nome: 'Pacote Rastreamento',
    icone: IconMapPin,
    preco: 'R$ 47,90',
    periodo: '/mês',
    resumo: 'Tenha mais segurança e controle sobre seu veículo com a instalação de um rastreador.',
    itens: [
      'Instalação do equipamento de rastreamento.',
      'Acompanhamento da localização do veículo em tempo real.',
      'Mais controle sobre a localização do seu patrimônio.',
      'Facilidade para consultar a localização do veículo.',
    ],
    rodape: 'Mais segurança para você e mais tranquilidade no dia a dia.',
  },
] as const

const botao = 'inline-flex min-h-12 cursor-pointer items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-link)] disabled:cursor-not-allowed disabled:opacity-55'
const primario = `${botao} bg-[var(--portal-acao)] text-[var(--portal-acao-texto)] hover:bg-[var(--portal-acao-hover)]`
const secundario = `${botao} border border-[var(--portal-borda)] hover:bg-[var(--portal-selecao)]`
const detalhes = `${botao} gap-2 border border-[color-mix(in_srgb,var(--portal-link)_55%,transparent)] bg-[color-mix(in_srgb,var(--portal-link)_10%,transparent)] text-[var(--portal-link)] hover:bg-[color-mix(in_srgb,var(--portal-link)_20%,transparent)]`

export default function PacotesLiberty({ pendente, indisponiveis, semVeiculo, onContratar, chavePublica, documento, onPagar, onConferir }: {
  pendente: boolean
  indisponiveis: ReadonlySet<string>
  semVeiculo: boolean
  onContratar: (pacote: PacoteId, modalidade: Modalidade, autorizaRastreamento: boolean) => void
  /** Chave pública do Mercado Pago: com ela o pagamento é feito aqui mesmo; sem ela, abre o link do Mercado Pago. */
  chavePublica?: string
  documento?: string
  onPagar?: (pacote: PacoteId, modalidade: Modalidade, autorizaRastreamento: boolean, pagamento: PagamentoCheckout) => Promise<ResultadoCheckout>
  onConferir?: (contratoId: string) => Promise<{ ativo: boolean; cancelado: boolean }>
}) {
  const [pagando, setPagando] = useState(false)
  const noSite = !!(chavePublica && documento && onPagar && onConferir)
  const dialogoContrato = useRef<HTMLDialogElement>(null)
  const [contratando, setContratando] = useState<Pacote>()
  const [modalidade, setModalidade] = useState<Modalidade>('avista')
  const [autoriza, setAutoriza] = useState(false)
  const contratar = (p: Pacote) => {
    dialogo.current?.close()
    setContratando(p); setAutoriza(false); setPagando(false)
    setModalidade(p.id === 'quitacao' ? 'avista' : 'mensal')
    dialogoContrato.current?.showModal()
  }
  const dialogo = useRef<HTMLDialogElement>(null)
  const [aberto, setAberto] = useState<Pacote>()
  const dialogoExemplo = useRef<HTMLDialogElement>(null)
  const [exemplo, setExemplo] = useState<Pacote>()

  const rotulo = (p: Pacote) => semVeiculo ? 'Sem veículo vinculado' : indisponiveis.has(p.servico) ? 'Já contratado ou solicitado' : 'Contratar'
  const bloqueado = (p: Pacote) => pendente || semVeiculo || indisponiveis.has(p.servico)
  const ver = (p: Pacote) => { setAberto(p); dialogo.current?.showModal() }
  const verExemplo = (p: Pacote) => { dialogo.current?.close(); setExemplo(p); dialogoExemplo.current?.showModal() }

  return (
    <section aria-labelledby="pacotes-liberty" className="space-y-5">
      <div>
        <h2 id="pacotes-liberty" className="text-xl font-semibold">Pacotes Liberty Car</h2>
        <p className="mt-1 text-sm text-[var(--portal-secundario)]">Mais tranquilidade, segurança e acompanhamento do seu veículo.</p>
      </div>
      <ul className="grid gap-5 md:grid-cols-3">
        {pacotes.map((p) => {
          const Icone = p.icone
          return (
            <li key={p.id} className="flex min-h-[30rem] flex-col rounded-2xl border border-[var(--portal-divisor)] bg-[var(--portal-campo)] p-7">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">{p.nome}</h3>
                <Icone size={28} aria-hidden className="text-[var(--portal-link)]" />
              </div>
              <p className="mt-5 text-5xl font-bold tracking-tight">{p.preco}</p>
              <p className="mt-1 text-sm text-[var(--portal-secundario)]">{p.periodo}</p>
              <p className="mt-4 text-base text-[var(--portal-secundario)]">{p.curto}</p>
              <ul className="mt-5 grow space-y-3 border-t border-[var(--portal-divisor)] pt-5 text-sm">
                {p.destaques.map((d) => (
                  <li key={d} className="flex gap-2.5"><IconCheck size={18} aria-hidden className="shrink-0 text-[var(--portal-link)]" />{d}</li>
                ))}
              </ul>
              <div className="mt-6 flex flex-col gap-2.5">
                <button type="button" disabled={bloqueado(p)} className={primario} onClick={() => contratar(p)}>{rotulo(p)}</button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button type="button" className={`${secundario} px-2`} aria-haspopup="dialog" onClick={() => ver(p)}>Ver detalhes</button>
                  <button type="button" className={`${detalhes} px-2`} aria-haspopup="dialog" onClick={() => verExemplo(p)}>Ver exemplo <IconArrowRight size={16} aria-hidden /></button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      <dialog ref={dialogo} onClose={() => setAberto(undefined)} onClick={(e) => { if (e.target === dialogo.current) dialogo.current?.close() }}
        aria-labelledby="pacote-titulo" className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-[var(--portal-divisor)] bg-[var(--portal-campo)] p-0 text-[var(--portal-texto,inherit)] backdrop:bg-black/60">
        {aberto && (
          <div className="max-h-[85vh] space-y-4 overflow-y-auto p-7">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="pacote-titulo" className="text-lg font-semibold">{aberto.nome}</h3>
                <p className="mt-1 text-3xl font-bold tracking-tight">{aberto.preco}</p>
                <p className="text-sm text-[var(--portal-secundario)]">{aberto.periodo}</p>
              </div>
              <button type="button" aria-label="Fechar" className={`${secundario} !min-h-9 !px-2`} onClick={() => dialogo.current?.close()}><IconX size={18} aria-hidden /></button>
            </div>
            <p className="text-sm text-[var(--portal-secundario)]">{aberto.resumo}</p>
            <p className="border-t border-[var(--portal-divisor)] pt-4 text-sm font-semibold">O que está incluso</p>
            <ul className="space-y-3 text-sm">
              {aberto.itens.map((item) => (
                <li key={item} className="flex gap-2.5"><IconCheck size={16} aria-hidden className="mt-0.5 shrink-0 text-[var(--portal-link)]" /><span>{item}</span></li>
              ))}
            </ul>
            <p className="rounded-lg bg-[color-mix(in_srgb,var(--portal-link)_10%,transparent)] p-3 text-sm font-medium">{aberto.rodape}</p>
            <button type="button" className={`${detalhes} w-full`} onClick={() => verExemplo(aberto)}>
              Ver exemplo do painel <IconArrowRight size={16} aria-hidden />
            </button>
            <button type="button" disabled={bloqueado(aberto)} className={`${primario} w-full`}
              onClick={() => contratar(aberto)}>{rotulo(aberto)}</button>
          </div>
        )}
      </dialog>
      <dialog ref={dialogoContrato} onClose={() => { setContratando(undefined); setPagando(false) }} onClick={(e) => { if (e.target === dialogoContrato.current) dialogoContrato.current?.close() }}
        aria-labelledby="contrato-titulo" className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-2xl border border-[var(--portal-divisor)] bg-[var(--portal-campo)] p-0 text-[var(--portal-texto,inherit)] backdrop:bg-black/60">
        {contratando && (() => {
          const id = contratando.id as PacoteId
          const modalidades = Object.keys(PACOTES[id].modalidades) as Modalidade[]
          const valor = valorDoPacote(id, modalidade) ?? 0
          const falta = id === 'rastreamento' && !autoriza
          if (pagando && noSite) return (
            <div className="max-h-[90vh] space-y-4 overflow-y-auto p-7">
              <div className="flex items-start justify-between gap-3">
                <h3 id="contrato-titulo" className="text-lg font-semibold">Pagamento · {contratando.nome}</h3>
                <button type="button" aria-label="Fechar" className={`${secundario} !min-h-9 !px-2`} onClick={() => dialogoContrato.current?.close()}><IconX size={18} aria-hidden /></button>
              </div>
              <CheckoutPacote nome={contratando.nome} valor={valor} modalidade={modalidade} chavePublica={chavePublica!} documento={documento!}
                onPagar={(pagamento) => onPagar!(id, modalidade, autoriza, pagamento)} onConferir={onConferir!}
                onVoltar={() => setPagando(false)} onConcluir={() => dialogoContrato.current?.close()} />
            </div>
          )
          return (
            <form method="post" className="max-h-[85vh] space-y-4 overflow-y-auto p-7" onSubmit={(e) => {
              e.preventDefault()
              if (falta) return
              if (noSite) { setPagando(true); return }
              dialogoContrato.current?.close()
              onContratar(id, modalidade, autoriza)
            }}>
              <div className="flex items-start justify-between gap-3">
                <h3 id="contrato-titulo" className="text-lg font-semibold">Contratar {contratando.nome}</h3>
                <button type="button" aria-label="Fechar" className={`${secundario} !min-h-9 !px-2`} onClick={() => dialogoContrato.current?.close()}><IconX size={18} aria-hidden /></button>
              </div>
              {modalidades.length > 1 && (
                <fieldset className="space-y-2">
                  <legend className="mb-1 text-sm font-semibold">Forma de pagamento</legend>
                  {modalidades.map((m) => (
                    <label key={m} className="flex cursor-pointer items-center gap-3 rounded-lg border border-[var(--portal-divisor)] p-3 text-sm has-[:checked]:border-[var(--portal-link)]">
                      <input type="radio" name="modalidade" value={m} checked={modalidade === m} onChange={() => setModalidade(m)} />
                      <span className="grow">{rotuloModalidade(m)}</span>
                      <strong>{formatCurrency((valorDoPacote(id, m) ?? 0) / 100)}</strong>
                    </label>
                  ))}
                </fieldset>
              )}
              <p className="text-3xl font-bold tracking-tight">{formatCurrency(valor / 100)} <span className="text-sm font-normal text-[var(--portal-secundario)]">{modalidade === 'avista' ? 'pagamento único' : 'por mês, renovação automática'}</span></p>
              {id === 'rastreamento' && (
                <label className="flex items-start gap-2 text-sm"><input required type="checkbox" className="mt-1" checked={autoriza} onChange={(e) => setAutoriza(e.target.checked)} /> Autorizo o monitoramento deste veículo conforme as condições da contratação.</label>
              )}
              <p className="text-xs text-[var(--portal-secundario)]">{noSite ? 'Você paga aqui mesmo, em ambiente seguro do Mercado Pago.' : 'Você será levado ao ambiente seguro do Mercado Pago para pagar.'} O serviço é ativado assim que o pagamento é confirmado.{modalidade === 'mensal' && ' Você pode cancelar quando quiser pelo portal.'}</p>
              <button type="submit" disabled={pendente || falta} className={`${primario} w-full`}>{noSite ? 'Continuar para o pagamento' : 'Ir para o pagamento'}</button>
            </form>
          )
        })()}
      </dialog>
      <dialog ref={dialogoExemplo} onClose={() => setExemplo(undefined)} onClick={(e) => { if (e.target === dialogoExemplo.current) dialogoExemplo.current?.close() }}
        aria-labelledby="exemplo-titulo" className="m-auto w-[min(64rem,calc(100vw-2rem))] rounded-2xl border border-[var(--portal-divisor)] bg-[var(--portal-fundo,var(--portal-campo))] p-0 text-[var(--portal-texto,inherit)] backdrop:bg-black/70">
        {exemplo && (
          <div className="max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 z-[1100] flex items-center justify-between gap-3 border-b border-[var(--portal-divisor)] bg-[var(--portal-campo)] px-6 py-4">
              <p id="exemplo-titulo" className="flex items-center gap-2 text-sm font-semibold">
                <IconEye aria-hidden size={20} className="text-amber-500" /> Exemplo do {exemplo.nome}
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs text-amber-500">DEMONSTRAÇÃO · dados fictícios</span>
              </p>
              <button type="button" aria-label="Fechar exemplo" className={`${secundario} !min-h-9 !px-2`} onClick={() => dialogoExemplo.current?.close()}><IconX size={18} aria-hidden /></button>
            </div>
            <div className="space-y-6 p-6">
              <p className="text-sm text-[var(--portal-secundario)]">Prévia de como o painel aparece depois de contratado. Pode clicar, abrir os detalhes e explorar.</p>
              <Exemplo id={exemplo.id} />
            </div>
          </div>
        )}
      </dialog>
    </section>
  )
}

const base = { id: 'demonstracao', veiculo: 'Chevrolet Onix 2021', placa: 'ABC1D23' }

/** Painel de demonstração do pacote, com dados fictícios gerados só ao abrir. */
function Exemplo({ id }: { id: Pacote['id'] }) {
  const [dados] = useState(() => ({ seguranca: demonstracaoSeguranca(), quitacao: demonstracaoQuitacao() }))
  if (id === 'seguranca') return <SegurancaCliente dados={{ ...base, servico: 'juridico', negociacoes: [], quitacao: null, ...dados.seguranca }} />
  if (id === 'quitacao') return <QuitacaoCliente dados={{ ...base, servico: 'quitacao', monitoramento: null, movimentacoes: [], ...dados.quitacao }} />
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-bold tracking-tight">Rastreamento</h2>
      <p className="text-[var(--portal-secundario)]">{base.veiculo} · {base.placa}</p>
      <RastreamentoCliente posicoes={[]} veiculo={base.veiculo} somenteDemo />
    </section>
  )
}
