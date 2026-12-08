'use client'

import { useRef, useState, useTransition, type FormEvent } from 'react'
import { IconPhotoPlus, IconX } from '@tabler/icons-react'
import { Button, Input, Modal, Select, useToast } from '@/app/components/ui'
import { formatDate } from '@/utils/format'
import { formatarCentavosInvestimento as moeda } from '@/utils/investimentos/modelo'
import { compactarFotos } from '@/app/components/investimentos/compactarFoto'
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
  const [fotos, setFotos] = useState<{ id: string; arquivo: File; url: string }[]>([])
  const [arrastando, setArrastando] = useState(false)
  const [aberto, setAberto] = useState(false)

  const entrada = useRef<HTMLInputElement>(null)
  const MAX_FOTOS = 20
  const limparFotos = () => { fotos.forEach((f) => URL.revokeObjectURL(f.url)); setFotos([]) }
  function adicionarFotos(lista: FileList | File[]) {
    const novas = Array.from(lista).filter((a) => a.type.startsWith('image/'))
    const vagas = MAX_FOTOS - fotos.length
    if (novas.length > vagas) toast.error(`Máximo de ${MAX_FOTOS} fotos. ${vagas > 0 ? `Foram adicionadas só as primeiras ${vagas}.` : ''}`)
    setFotos((atuais) => [...atuais, ...novas.slice(0, Math.max(0, vagas)).map((arquivo) => ({ id: crypto.randomUUID(), arquivo, url: URL.createObjectURL(arquivo) }))])
  }
  const removerFoto = (id: string) => setFotos((atuais) => {
    atuais.filter((f) => f.id === id).forEach((f) => URL.revokeObjectURL(f.url))
    return atuais.filter((f) => f.id !== id)
  })
  const definirCapa = (id: string) => setFotos((atuais) => [...atuais.filter((f) => f.id === id), ...atuais.filter((f) => f.id !== id)])

  function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const form = evento.currentTarget
    const dados = new FormData(form)
    if (fotos.length === 0) { toast.error('Adicione ao menos uma foto do carro.'); return }
    iniciar(async () => {
      try {
        for (const foto of await compactarFotos(fotos.map((f) => f.arquivo))) dados.append('fotos', foto)
        const r = await salvarCarroInvestimento(dados)
        if (r.erro) toast.error(r.erro)
        else { toast.success('Carro aberto para captação.'); form.reset(); limparFotos(); setAberto(false) }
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
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-semibold">Fotos do carro</p>
              <span className="text-xs text-neutral-500">{fotos.length}/{MAX_FOTOS} · a primeira é a capa</span>
            </div>
            <div
              onDragOver={(e) => { e.preventDefault(); setArrastando(true) }}
              onDragLeave={() => setArrastando(false)}
              onDrop={(e) => { e.preventDefault(); setArrastando(false); adicionarFotos(e.dataTransfer.files) }}
              className={`flex flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center text-sm transition-colors ${arrastando ? 'border-liberty bg-liberty/10' : 'border-neutral-200/40'}`}
            >
              <IconPhotoPlus size={28} aria-hidden className="text-neutral-500" />
              <p>Arraste as fotos aqui ou</p>
              <Button type="button" size="sm" variant="secondary" disabled={fotos.length >= MAX_FOTOS} onClick={() => entrada.current?.click()}>Escolher fotos</Button>
              <p className="text-xs text-neutral-500">Até {MAX_FOTOS} imagens. Elas são reduzidas automaticamente antes do envio.</p>
              <input ref={entrada} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-label="Selecionar fotos do carro"
                onChange={(e) => { if (e.target.files) adicionarFotos(e.target.files); e.target.value = '' }} />
            </div>
            {fotos.length > 0 && (
              <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                {fotos.map((f, i) => (
                  <li key={f.id} className="group relative overflow-hidden rounded-lg border border-neutral-200/30">
                    <img src={f.url} alt={`Foto ${i + 1}`} className="aspect-[4/3] w-full object-cover" />
                    {i === 0 && <span className="absolute left-1.5 top-1.5 rounded bg-liberty px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">Capa</span>}
                    <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-black/60 p-1">
                      {i > 0 ? <button type="button" className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-white hover:bg-white/20" onClick={() => definirCapa(f.id)}>Tornar capa</button> : <span />}
                      <button type="button" aria-label={`Remover foto ${i + 1}`} className="rounded p-0.5 text-white hover:bg-white/20" onClick={() => removerFoto(f.id)}><IconX size={14} aria-hidden /></button>
                    </div>
                  </li>
                ))}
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
