'use client'

import { useState, useTransition, type FormEvent, type ReactNode } from 'react'
import { Button, Input, Select, Textarea, useToast } from '@/app/components/ui'
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format'
import {
  AVALIACOES_QUITACAO, RISCOS, SITUACOES_MOVIMENTACAO, TIPOS_MOVIMENTACAO, paraDataHoraLocal, valorEmReais,
} from '@/utils/pos-venda/acompanhamento-modelo'
import type { carregarPosVendaInterno } from '@/utils/pos-venda/repositorio'
import {
  salvarAvaliacao, salvarMonitoramento, salvarMovimentacao, salvarNegociacao, salvarPainelQuitacao, salvarProjecao,
} from './acompanhamento-actions'

type Acomp = NonNullable<Awaited<ReturnType<typeof carregarPosVendaInterno>>['contratos'][number]['acompanhamento']>
type Mov = Acomp['movimentacoes'][number]
type Neg = Acomp['negociacoes'][number]
type Resposta = { erro?: string; sucesso?: true }

const opcoes = <T extends Record<string, { rotulo: string }>>(o: T) => Object.entries(o).map(([value, { rotulo }]) => ({ value, label: rotulo }))
const caixa = 'space-y-3 rounded-lg border border-neutral-200 p-4'

function useEnvio() {
  const [pendente, iniciar] = useTransition()
  const toast = useToast()
  function enviar(evento: FormEvent<HTMLFormElement>, acao: (dados: FormData) => Promise<Resposta>, sucesso: string, limpar = false) {
    evento.preventDefault()
    const form = evento.currentTarget
    const dados = new FormData(form)
    iniciar(async () => {
      try {
        const r = await acao(dados)
        if (r.erro) toast.error(r.erro)
        else {
          toast.success(sucesso)
          if (limpar) form.reset()
        }
      } catch {
        toast.error('Não foi possível salvar. Tente novamente.')
      }
    })
  }
  return { pendente, enviar }
}

function Bloco({ titulo, children, aberto }: { titulo: string; children: ReactNode; aberto?: boolean }) {
  return (
    <details open={aberto} className="rounded-lg border border-neutral-200 p-3">
      <summary className="cursor-pointer font-medium">{titulo}</summary>
      <div className="mt-3 space-y-4">{children}</div>
    </details>
  )
}

function FormMonitoramento({ id, dados }: { id: string; dados: Acomp['monitoramento'] }) {
  const { pendente, enviar } = useEnvio()
  return (
    <form className={caixa} onSubmit={(e) => enviar(e, (d) => salvarMonitoramento(id, d), 'Classificação de risco atualizada.')}>
      <p className="text-sm font-semibold">Classificação de risco {dados && <span className="font-normal text-neutral-600">· hoje: {RISCOS[dados.risco].rotulo}, por {dados.atualizadoPor}</span>}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Select name="risco" label="Risco" defaultValue={dados?.risco ?? 'baixo'} options={opcoes(RISCOS)} />
        <Input name="situacao" label="Situação do monitoramento" maxLength={120} placeholder="Ex.: Monitoramento diário ativo" defaultValue={dados?.situacao ?? ''} />
        <Input name="ultimaConsulta" label="Última consulta" type="datetime-local" defaultValue={dados?.ultimaConsulta ? paraDataHoraLocal(dados.ultimaConsulta) : ''} hint="Em branco usa agora." />
        <Input name="proximaVerificacao" label="Próxima verificação" type="date" defaultValue={dados?.proximaVerificacao ?? ''} />
      </div>
      <Textarea name="justificativa" label="Justificativa (visível ao cliente)" required maxLength={800} defaultValue={dados?.justificativa ?? ''}
        placeholder="Ex.: Nenhuma ação judicial localizada nas consultas de hoje." />
      <Button type="submit" size="sm" loading={pendente}>Salvar classificação</Button>
    </form>
  )
}

function FormMovimentacao({ id, mov, aoSalvar }: { id: string; mov?: Mov; aoSalvar?: () => void }) {
  const { pendente, enviar } = useEnvio()
  return (
    <form className={caixa} onSubmit={(e) => enviar(e, async (d) => { const r = await salvarMovimentacao(id, mov?.id ?? '', d); if (!r.erro) aoSalvar?.(); return r }, mov ? 'Movimentação atualizada.' : 'Movimentação publicada.', !mov)}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Select name="tipo" label="Tipo de movimentação" defaultValue={mov?.tipo ?? 'processo'} options={TIPOS_MOVIMENTACAO.map((t) => ({ value: t.id, label: t.nome }))} />
        <Input name="em" label="Data e horário" type="datetime-local" defaultValue={mov ? paraDataHoraLocal(mov.em) : ''} hint="Em branco usa agora." />
        <Select name="nivel" label="Situação" defaultValue={mov?.nivel ?? 'informativo'} options={Object.entries(SITUACOES_MOVIMENTACAO).map(([value, label]) => ({ value, label }))} />
        <Select name="relevancia" label="Relevância" defaultValue={mov?.relevancia || 'baixa'} options={[{ value: 'baixa', label: 'Baixa' }, { value: 'media', label: 'Média' }, { value: 'alta', label: 'Alta' }]} />
        <Input name="fonte" label="Fonte da informação" maxLength={160} placeholder="Ex.: Tribunal de Justiça, RENAJUD" defaultValue={mov?.fonte ?? ''} />
        <Input name="status" label="Situação da ocorrência" maxLength={120} placeholder="Ex.: Em análise" defaultValue={mov?.status ?? ''} />
      </div>
      <Textarea name="texto" label="Descrição detalhada (visível ao cliente)" required maxLength={2000} defaultValue={mov?.texto ?? ''}
        placeholder="Ex.: Foi identificada uma nova movimentação no processo relacionado ao veículo." />
      <Textarea name="providencia" label="Providência da Liberty" maxLength={1200} defaultValue={mov?.providencia ?? ''} placeholder="Ex.: Ocorrência encaminhada para análise jurídica." />
      <Input name="responsavel" label="Responsável (opcional)" maxLength={120} placeholder="Ex.: Nome do advogado" defaultValue={mov?.responsavel ?? ''} />
      <Input name="anexo" label={mov?.anexo ? `Substituir anexo (atual: ${mov.anexo.nome})` : 'Anexo (PDF, PNG ou JPG, até 10 MB)'} type="file" accept=".pdf,.png,.jpg,.jpeg" />
      <Button type="submit" size="sm" loading={pendente}>{mov ? 'Salvar alterações' : 'Publicar movimentação'}</Button>
    </form>
  )
}

function ItemMovimentacao({ id, mov }: { id: string; mov: Mov }) {
  const tipo = TIPOS_MOVIMENTACAO.find((t) => t.id === mov.tipo)?.nome ?? 'Atualização'
  return (
    <li className="py-2 text-sm">
      <details>
        <summary className="cursor-pointer">{formatDateTime(mov.em)} · {tipo} · {SITUACOES_MOVIMENTACAO[mov.nivel as keyof typeof SITUACOES_MOVIMENTACAO] ?? 'Informativo'}
          {mov.revisoes.length > 0 && <span className="text-neutral-500"> · editada {mov.revisoes.length}x (última por {mov.revisoes.at(-1)?.por})</span>}
        </summary>
        <div className="mt-2 space-y-2">
          {mov.anexo && <a className="font-semibold text-liberty-deep hover:underline" href={`/dashboard/pos-venda/anexos/${id}/mov/${mov.id}`}>Baixar {mov.anexo.nome}</a>}
          <FormMovimentacao id={id} mov={mov} />
        </div>
      </details>
    </li>
  )
}

function FormNegociacao({ id, neg }: { id: string; neg?: Neg }) {
  const { pendente, enviar } = useEnvio()
  return (
    <form className={caixa} onSubmit={(e) => enviar(e, (d) => salvarNegociacao(id, neg?.id ?? '', d), neg ? 'Proposta atualizada.' : 'Proposta registrada.', !neg)}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input name="data" label="Data da negociação" type="date" required defaultValue={neg?.data ?? ''} />
        <Input name="valor" label="Valor apresentado pelo banco (R$)" required inputMode="decimal" placeholder="Ex.: 12.800,00" defaultValue={valorEmReais(neg?.valorCentavos)} />
        <Input name="instituicao" label="Instituição financeira" required maxLength={120} placeholder="Ex.: Banco Santander" defaultValue={neg?.instituicao ?? ''} />
        <Input name="validade" label="Validade da proposta" type="date" defaultValue={neg?.validade ?? ''} />
        <Input name="responsavel" label="Responsável pela negociação" maxLength={120} placeholder="Ex.: Nome de quem negociou" defaultValue={neg?.responsavel ?? ''} />
      </div>
      <Textarea name="observacoes" label="Observações (visíveis ao cliente)" maxLength={1200} defaultValue={neg?.observacoes ?? ''} placeholder="Ex.: Banco aceitou reduzir após nova rodada." />
      <Input name="anexo" label={neg?.anexo ? `Substituir comprovante (atual: ${neg.anexo.nome})` : 'Comprovante (PDF, PNG ou JPG, até 10 MB)'} type="file" accept=".pdf,.png,.jpg,.jpeg" />
      <Button type="submit" size="sm" loading={pendente}>{neg ? 'Salvar alterações' : 'Registrar proposta'}</Button>
    </form>
  )
}

function PainelQuitacaoAdmin({ id, dados }: { id: string; dados: Acomp }) {
  const { pendente: p1, enviar: e1 } = useEnvio()
  const { pendente: p2, enviar: e2 } = useEnvio()
  const { pendente: p3, enviar: e3 } = useEnvio()
  const q = dados.quitacao
  return (
    <div className="space-y-4">
      <form className={caixa} onSubmit={(e) => e1(e, (d) => salvarPainelQuitacao(id, d), 'Dados da dívida atualizados.')}>
        <p className="text-sm font-semibold">Dívida de referência</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input name="valorInicial" label="Valor inicial de referência (R$)" inputMode="decimal" placeholder="Ex.: 18.000,00" defaultValue={valorEmReais(q?.valorInicialCentavos)} hint="Em branco usa a proposta mais antiga." />
          <Input name="instituicao" label="Instituição financeira" maxLength={120} placeholder="Ex.: Banco Santander" defaultValue={q?.instituicao ?? ''} />
        </div>
        <Button type="submit" size="sm" loading={p1}>Salvar</Button>
      </form>

      <div className="space-y-2">
        <p className="text-sm font-semibold">Nova proposta de quitação</p>
        <FormNegociacao id={id} />
      </div>
      {dados.negociacoes.length > 0 && (
        <ul className="divide-y divide-neutral-200">
          {dados.negociacoes.map((n) => (
            <li key={n.id} className="py-2 text-sm">
              <details>
                <summary className="cursor-pointer">{formatDate(n.data)} · {formatCurrency(n.valorCentavos / 100)} · {n.instituicao}</summary>
                <div className="mt-2 space-y-2">
                  {n.anexo && <a className="font-semibold text-liberty-deep hover:underline" href={`/dashboard/pos-venda/anexos/${id}/neg/${n.id}`}>Baixar {n.anexo.nome}</a>}
                  <FormNegociacao id={id} neg={n} />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}

      <form className={caixa} onSubmit={(e) => e2(e, (d) => salvarProjecao(id, d), 'Projeção atualizada.')}>
        <p className="text-sm font-semibold">Projeção de quitação <span className="font-normal text-neutral-600">(estimativa, não promessa)</span></p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input name="minimo" label="Faixa mínima (R$)" required inputMode="decimal" placeholder="Ex.: 10.500,00" defaultValue={valorEmReais(q?.projecao?.minCentavos)} />
          <Input name="maximo" label="Faixa máxima (R$)" required inputMode="decimal" placeholder="Ex.: 12.000,00" defaultValue={valorEmReais(q?.projecao?.maxCentavos)} />
          <Input name="periodo" label="Período estimado" required maxLength={80} placeholder="Ex.: Próximos 60 dias" defaultValue={q?.projecao?.periodo ?? ''} />
        </div>
        <Textarea name="comentario" label="Comentários da equipe" maxLength={1200} defaultValue={q?.projecao?.comentario ?? ''} placeholder="Ex.: Banco sinalizou nova rodada de descontos." />
        <Button type="submit" size="sm" loading={p2}>Salvar projeção</Button>
      </form>

      <form className={caixa} onSubmit={(e) => e3(e, (d) => salvarAvaliacao(id, d), 'Avaliação atualizada.')}>
        <p className="text-sm font-semibold">Avaliação do momento para quitar</p>
        <Select name="nivel" label="Avaliação" defaultValue={q?.avaliacao?.nivel ?? 'ainda_nao'} options={opcoes(AVALIACOES_QUITACAO)} />
        <Textarea name="justificativa" label="Justificativa (visível ao cliente)" required maxLength={800} defaultValue={q?.avaliacao?.justificativa ?? ''} placeholder="Ex.: O valor caiu 15% no último mês." />
        <Textarea name="observacao" label="Observação personalizada ao cliente" maxLength={1200} defaultValue={q?.avaliacao?.observacao ?? ''}
          placeholder="Ex.: Conseguimos uma nova redução. Seguimos buscando condições melhores." />
        <Button type="submit" size="sm" loading={p3}>Salvar avaliação</Button>
      </form>
    </div>
  )
}

export default function AcompanhamentoAdmin({ id, dados, juridico, quitacao }: { id: string; dados: Acomp; juridico: boolean; quitacao: boolean }) {
  const [novo, setNovo] = useState(0)
  return (
    <div className="space-y-3">
      {juridico && (
        <Bloco titulo="Pacote Segurança · monitoramento jurídico">
          <FormMonitoramento id={id} dados={dados.monitoramento} />
          <div className="space-y-2">
            <p className="text-sm font-semibold">Nova movimentação</p>
            <FormMovimentacao key={novo} id={id} aoSalvar={() => setNovo((n) => n + 1)} />
          </div>
          {dados.movimentacoes.length > 0 && (
            <div>
              <p className="text-sm font-semibold">Movimentações registradas</p>
              <ul className="divide-y divide-neutral-200">{dados.movimentacoes.map((m) => <ItemMovimentacao key={m.id} id={id} mov={m} />)}</ul>
            </div>
          )}
        </Bloco>
      )}
      {quitacao && <Bloco titulo="Pacote Quitação · negociações"><PainelQuitacaoAdmin id={id} dados={dados} /></Bloco>}
    </div>
  )
}
