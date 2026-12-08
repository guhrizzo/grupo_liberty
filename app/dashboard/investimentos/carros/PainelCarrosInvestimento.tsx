'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { Button, Input, Modal, Select, useToast } from '@/app/components/ui'
import { formatDate } from '@/utils/format'
import { formatarCentavosInvestimento as moeda } from '@/utils/investimentos/modelo'
import CompartilharCarro from '@/app/components/investimentos/CompartilharCarro'
import { formatarPercentual, linkDoCarro, prazoDoCarro, RESGATES, SITUACOES_APORTE } from '@/utils/investimentos/carros-modelo'
import type { carregarCarrosInternos } from '@/utils/investimentos/carros'
import { excluirCarroInvestimento, reembolsoFeitoInvestimento, resgatePagoInvestimento, salvarCarroInvestimento, situacaoCarroInvestimento } from './actions'

type Dados = Awaited<ReturnType<typeof carregarCarrosInternos>>
const card = 'rounded-xl border border-neutral-200 bg-white p-5'
const SITUACAO_CARRO = { captando: 'Captando', fechado: 'Captação fechada', vendido: 'Vendido' } as const

export default function PainelCarrosInvestimento({ carros, aportes, urlBase }: Dados & { urlBase: string }) {
  const [pendente, iniciar] = useTransition()
  const toast = useToast()
  const executar = (acao: () => Promise<{ erro?: string }>, sucesso: string) => iniciar(async () => {
    try {
      const r = await acao()
      if (r.erro) toast.error(r.erro); else toast.success(sucesso)
    } catch { toast.error('Não foi possível concluir. Tente novamente.') }
  })
  const [previas, setPrevias] = useState<string[]>([])
  const [aberto, setAberto] = useState(false)

  function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const form = evento.currentTarget
    const dados = new FormData(form)
    iniciar(async () => {
      try {
        const r = await salvarCarroInvestimento(dados)
        if (r.erro) toast.error(r.erro)
        else { toast.success('Carro aberto para captação.'); form.reset(); setPrevias([]); setAberto(false) }
      } catch { toast.error('Não foi possível salvar.') }
    })
  }

  return (
    <div className="space-y-7">
      <div>
        <Button type="button" onClick={() => setAberto(true)}>Abrir carro para captação</Button>
      </div>
      <Modal open={aberto} onClose={() => setAberto(false)} title="Abrir carro para captação" size="lg">
        <form method="post" onSubmit={salvar} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
            <Input name="nome" label="Nome do carro" required minLength={2} maxLength={100} placeholder="Ex.: Chevrolet Onix 1.0 LT 2021" />
            <Input name="placa" label="Placa (opcional)" maxLength={10} placeholder="Ex.: ABC1D23" />
          </div>
          <div className="space-y-2">
            <label className="block text-sm font-semibold" htmlFor="fotos-carro">Fotos do carro (até 5, a primeira é a capa)</label>
            <input id="fotos-carro" name="fotos" type="file" accept="image/*" multiple required
              className="block w-full cursor-pointer rounded-lg border border-neutral-200/30 p-2 text-sm file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-liberty file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white"
              onChange={(e) => {
                previas.forEach((url) => URL.revokeObjectURL(url))
                setPrevias(Array.from(e.target.files ?? []).slice(0, 5).map((arquivo) => URL.createObjectURL(arquivo)))
              }} />
            {previas.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {previas.map((url, i) => <li key={url}><img src={url} alt={`Prévia da foto ${i + 1}`} className="h-16 w-24 rounded-lg object-cover" /></li>)}
              </ul>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input name="prazo" label="Prazo do retorno estimado (dias)" required inputMode="numeric" pattern="[0-9]{1,3}" maxLength={3} placeholder="Ex.: 20 ou 30" />
            <Input name="meta" label="Meta de captação (R$)" required inputMode="decimal" placeholder="Ex.: 50.000,00" />
            <Input name="minimo" label="Aporte mínimo (R$)" required inputMode="decimal" placeholder="Ex.: 1.000,00" />
          </div>
          <fieldset className="space-y-4 border-t border-neutral-200/20 pt-5">
            <legend className="text-sm font-semibold">Rendimento (%)</legend>
            <div className="grid gap-4">
              <div className="space-y-3 rounded-xl border border-neutral-200/30 p-4">
                <p className="text-sm font-medium">1ª rodada do investidor</p>
                <div className="grid grid-cols-2 gap-4">
                  <Input name="primeira30" label="30 dias" required inputMode="decimal" defaultValue="10" placeholder="Ex.: 10" />
                  <Input name="primeiraVenda" label="Na venda" required inputMode="decimal" defaultValue="10" placeholder="Ex.: 10" />
                </div>
              </div>
              <div className="space-y-3 rounded-xl border border-neutral-200/30 p-4">
                <p className="text-sm font-medium">Demais rodadas</p>
                <div className="grid grid-cols-2 gap-4">
                  <Input name="demais30" label="30 dias" required inputMode="decimal" defaultValue="8" placeholder="Ex.: 8" />
                  <Input name="demaisVenda" label="Na venda" required inputMode="decimal" defaultValue="8" placeholder="Ex.: 8" />
                </div>
              </div>
            </div>
          </fieldset>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAberto(false)}>Cancelar</Button>
            <Button type="submit" loading={pendente}>Abrir captação</Button>
          </div>
        </form>
      </Modal>

      <section className="space-y-3" aria-labelledby="carros-abertos">
        <h2 id="carros-abertos" className="text-xl font-semibold">Carros</h2>
        {carros.length === 0 && <p className={card}>Nenhum carro aberto para captação.</p>}
        {carros.map((c) => {
          const total = c.captadoCentavos + c.reservadoCentavos
          return (
            <article key={c.id} className={`${card} flex flex-wrap gap-4`}>
              {c.foto && <img src={c.foto} alt={c.nome} className="h-24 w-36 rounded-lg object-cover" />}
              <div className="min-w-0 grow space-y-1 text-sm">
                <h3 className="font-semibold text-neutral-900">{c.nome}{c.placa && ` · ${c.placa}`} <span className="ml-2 font-normal text-neutral-600">· {SITUACAO_CARRO[c.situacao]}</span></h3>
                <p>Captado {moeda(c.captadoCentavos)} de {moeda(c.metaCentavos)}{c.reservadoCentavos > 0 && ` (+ ${moeda(c.reservadoCentavos)} aguardando pagamento)`} · mínimo {moeda(c.minimoCentavos)} · retorno estimado em {prazoDoCarro(c)} dias</p>
                <p className="text-neutral-600">1ª rodada {formatarPercentual(c.taxas.primeira.d30)} / {formatarPercentual(c.taxas.primeira.venda)} · demais {formatarPercentual(c.taxas.demais.d30)} / {formatarPercentual(c.taxas.demais.venda)} (30 dias / venda)</p>
                <progress className="h-2 w-full" value={Math.min(total, c.metaCentavos)} max={c.metaCentavos} aria-label="Captação" />
                {c.situacao !== 'vendido' && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <CompartilharCarro url={linkDoCarro(urlBase, c.id)} nome={c.nome} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-neutral-200/30 px-3 text-sm font-semibold hover:bg-neutral-200/10" />
                    <Button type="button" size="sm" variant="secondary" disabled={pendente}
                      onClick={() => executar(() => situacaoCarroInvestimento(c.id, c.situacao === 'captando' ? 'fechado' : 'captando'), 'Situação atualizada.')}>
                      {c.situacao === 'captando' ? 'Fechar captação' : 'Reabrir captação'}
                    </Button>
                    <Button type="button" size="sm" variant="secondary" disabled={pendente} onClick={() => {
                      if (window.confirm('Marcar o carro como vendido? Os resgates "na venda" passam a poder ser pagos.')) executar(() => situacaoCarroInvestimento(c.id, 'vendido'), 'Carro marcado como vendido.')
                    }}>Marcar como vendido</Button>
                    {c.captadoCentavos === 0 && c.reservadoCentavos === 0 && (
                      <Button type="button" size="sm" variant="secondary" disabled={pendente} onClick={() => {
                        if (window.confirm('Excluir este carro? Só é possível se ele nunca recebeu aportes.')) executar(() => excluirCarroInvestimento(c.id), 'Carro excluído.')
                      }}>Excluir</Button>
                    )}
                  </div>
                )}
              </div>
            </article>
          )
        })}
      </section>

      <section className="space-y-3" aria-labelledby="aportes-carros">
        <h2 id="aportes-carros" className="text-xl font-semibold">Aportes</h2>
        {aportes.length === 0 && <p className={card}>Nenhum aporte registrado.</p>}
        {aportes.map((a) => (
          <article key={a.id} className={`${card} space-y-1 text-sm`}>
            <div className="flex flex-wrap justify-between gap-2">
              <h3 className="font-semibold text-neutral-900">{a.nomeCliente} · {a.carroNome}</h3>
              <span className="font-medium">{SITUACOES_APORTE[a.situacao]}</span>
            </div>
            <p>Aporte {moeda(a.valorCentavos)} · {RESGATES[a.resgate].rotulo}{a.taxaBp != null && ` · ${formatarPercentual(a.taxaBp)} (${a.rodada === 'primeira' ? '1ª rodada' : 'demais'})`}</p>
            {a.retornoCentavos != null && <p>A devolver: <strong>{moeda(a.retornoCentavos)}</strong>{a.resgateEm && ` até ${formatDate(a.resgateEm)}`}</p>}
            {a.pagoEm && <p className="text-neutral-600">Resgate pago em {formatDate(a.pagoEm.slice(0, 10))}</p>}
            {a.reembolsoPendente && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 p-3 text-amber-900">
                <span>Pagamento aprovado depois do cancelamento: devolva {moeda(a.valorCentavos)} pelo Mercado Pago.</span>
                <Button type="button" size="sm" variant="secondary" disabled={pendente} onClick={() => executar(() => reembolsoFeitoInvestimento(a.id), 'Reembolso registrado.')}>Reembolso feito</Button>
              </div>
            )}
            {a.situacao === 'ativo' && (
              <Button type="button" size="sm" variant="secondary" disabled={pendente} onClick={() => {
                if (window.confirm('Confirma que o resgate já foi pago ao investidor?')) executar(() => resgatePagoInvestimento(a.id), 'Resgate registrado como pago.')
              }}>Marcar resgate como pago</Button>
            )}
          </article>
        ))}
      </section>
    </div>
  )
}
