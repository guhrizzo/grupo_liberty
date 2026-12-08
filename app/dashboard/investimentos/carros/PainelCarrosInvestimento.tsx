'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { Button, Input, Select, useToast } from '@/app/components/ui'
import { formatDate } from '@/utils/format'
import { formatarCentavosInvestimento as moeda } from '@/utils/investimentos/modelo'
import { formatarPercentual, RESGATES, SITUACOES_APORTE } from '@/utils/investimentos/carros-modelo'
import type { carregarCarrosInternos } from '@/utils/investimentos/carros'
import { reembolsoFeitoInvestimento, resgatePagoInvestimento, salvarCarroInvestimento, situacaoCarroInvestimento } from './actions'

type Dados = Awaited<ReturnType<typeof carregarCarrosInternos>>
const card = 'rounded-xl border border-neutral-200 bg-white p-5'
const SITUACAO_CARRO = { captando: 'Captando', fechado: 'Captação fechada', vendido: 'Vendido' } as const

export default function PainelCarrosInvestimento({ carros, aportes, veiculos }: Dados) {
  const [pendente, iniciar] = useTransition()
  const toast = useToast()
  const executar = (acao: () => Promise<{ erro?: string }>, sucesso: string) => iniciar(async () => {
    try {
      const r = await acao()
      if (r.erro) toast.error(r.erro); else toast.success(sucesso)
    } catch { toast.error('Não foi possível concluir. Tente novamente.') }
  })
  const [veiculoId, setVeiculoId] = useState('')

  function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const form = evento.currentTarget
    const dados = new FormData(form)
    dados.set('veiculoId', veiculoId)
    iniciar(async () => {
      try {
        const r = await salvarCarroInvestimento(dados)
        if (r.erro) toast.error(r.erro)
        else { toast.success('Carro aberto para captação.'); form.reset(); setVeiculoId('') }
      } catch { toast.error('Não foi possível salvar.') }
    })
  }

  return (
    <div className="space-y-7">
      <details className={card}>
        <summary className="cursor-pointer font-semibold">Abrir carro para captação</summary>
        <form method="post" onSubmit={salvar} className="mt-4 space-y-3">
          <Select label="Carro do estoque (nome e foto vêm do cadastro do veículo)" value={veiculoId} onChange={(e) => setVeiculoId(e.target.value)}
            options={[{ value: '', label: 'Selecione um carro' }, ...veiculos.map(({ id, nome, placa }) => ({ value: id, label: placa ? `${nome} · ${placa}` : nome }))]} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input name="meta" label="Meta de captação (R$)" required inputMode="decimal" placeholder="Ex.: 50.000,00" />
            <Input name="minimo" label="Aporte mínimo (R$)" required inputMode="decimal" placeholder="Ex.: 1.000,00" />
          </div>
          <p className="text-sm font-medium">Rendimento (%)</p>
          <div className="grid gap-3 sm:grid-cols-4">
            <Input name="primeira30" label="1ª rodada · 30 dias" required inputMode="decimal" defaultValue="10" placeholder="Ex.: 10" />
            <Input name="primeiraVenda" label="1ª rodada · na venda" required inputMode="decimal" defaultValue="10" placeholder="Ex.: 10" />
            <Input name="demais30" label="Demais · 30 dias" required inputMode="decimal" defaultValue="8" placeholder="Ex.: 8" />
            <Input name="demaisVenda" label="Demais · na venda" required inputMode="decimal" defaultValue="8" placeholder="Ex.: 8" />
          </div>
          <Button type="submit" size="sm" loading={pendente} disabled={!veiculoId}>Abrir captação</Button>
        </form>
      </details>

      <section className="space-y-3" aria-labelledby="carros-abertos">
        <h2 id="carros-abertos" className="text-xl font-semibold">Carros</h2>
        {carros.length === 0 && <p className={card}>Nenhum carro aberto para captação.</p>}
        {carros.map((c) => {
          const total = c.captadoCentavos + c.reservadoCentavos
          return (
            <article key={c.id} className={`${card} flex flex-wrap gap-4`}>
              {c.foto && <img src={c.foto} alt={c.nome} className="h-24 w-36 rounded-lg object-cover" />}
              <div className="min-w-0 grow space-y-1 text-sm">
                <h3 className="font-semibold text-neutral-900">{c.nome} <span className="ml-2 font-normal text-neutral-600">· {SITUACAO_CARRO[c.situacao]}</span></h3>
                <p>Captado {moeda(c.captadoCentavos)} de {moeda(c.metaCentavos)}{c.reservadoCentavos > 0 && ` (+ ${moeda(c.reservadoCentavos)} aguardando pagamento)`} · mínimo {moeda(c.minimoCentavos)}</p>
                <p className="text-neutral-600">1ª rodada {formatarPercentual(c.taxas.primeira.d30)} / {formatarPercentual(c.taxas.primeira.venda)} · demais {formatarPercentual(c.taxas.demais.d30)} / {formatarPercentual(c.taxas.demais.venda)} (30 dias / venda)</p>
                <progress className="h-2 w-full" value={Math.min(total, c.metaCentavos)} max={c.metaCentavos} aria-label="Captação" />
                {c.situacao !== 'vendido' && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Button type="button" size="sm" variant="secondary" disabled={pendente}
                      onClick={() => executar(() => situacaoCarroInvestimento(c.id, c.situacao === 'captando' ? 'fechado' : 'captando'), 'Situação atualizada.')}>
                      {c.situacao === 'captando' ? 'Fechar captação' : 'Reabrir captação'}
                    </Button>
                    <Button type="button" size="sm" variant="secondary" disabled={pendente} onClick={() => {
                      if (window.confirm('Marcar o carro como vendido? Os resgates "na venda" passam a poder ser pagos.')) executar(() => situacaoCarroInvestimento(c.id, 'vendido'), 'Carro marcado como vendido.')
                    }}>Marcar como vendido</Button>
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
