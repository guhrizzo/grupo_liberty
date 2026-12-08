import 'server-only'
import { adminStorage } from '@/utils/firebase/admin'
import {
  avaliacaoValida, riscoValido, situacaoMovimentacaoValida,
  type AnexoAcompanhamento, type Monitoramento, type Negociacao, type PainelQuitacao,
} from './acompanhamento-modelo'
import { servicosInclusos, type ContratoPosVenda } from './modelo'
import { contratosPosVenda, veiculosPosVenda } from './repositorio'
import { vendaPosVenda } from './vinculo'

const str = (v: unknown) => (typeof v === 'string' ? v : '')

export type Movimentacao = {
  id: string
  tipo: string
  texto: string
  em: string
  responsavel: string
  fonte: string
  relevancia: string
  nivel: string
  status: string
  providencia: string
  anexo: AnexoAcompanhamento | null
  revisoes: { em: string; por: string }[]
}

export type DadosAcompanhamento = {
  monitoramento: Monitoramento | null
  movimentacoes: Movimentacao[]
  quitacao: PainelQuitacao | null
  negociacoes: Negociacao[]
}

function lerAnexo(v: unknown): AnexoAcompanhamento | null {
  if (!v || typeof v !== 'object') return null
  const a = v as Record<string, unknown>
  return typeof a.path === 'string' && a.path ? { path: a.path, nome: str(a.nome), tamanho: Number(a.tamanho) || 0, contentType: str(a.contentType) } : null
}

/** Anexo sem o caminho interno do storage: o navegador só recebe o nome e o tamanho. */
export const anexoPublico = (a: AnexoAcompanhamento | null) => (a ? { ...a, path: '' } : null)

export function lerMonitoramento(v: unknown): Monitoramento | null {
  if (!v || typeof v !== 'object') return null
  const m = v as Record<string, unknown>
  if (!riscoValido(m.risco)) return null
  return {
    risco: m.risco, justificativa: str(m.justificativa), situacao: str(m.situacao), ultimaConsulta: str(m.ultimaConsulta),
    proximaVerificacao: str(m.proximaVerificacao), atualizadoEm: str(m.atualizadoEm), atualizadoPor: str(m.atualizadoPor),
  }
}

export function lerPainelQuitacao(v: unknown): PainelQuitacao | null {
  if (!v || typeof v !== 'object') return null
  const q = v as Record<string, Record<string, unknown> | unknown>
  const av = q.avaliacao as Record<string, unknown> | undefined
  const pr = q.projecao as Record<string, unknown> | undefined
  return {
    valorInicialCentavos: Number.isSafeInteger(q.valorInicialCentavos) ? (q.valorInicialCentavos as number) : null,
    instituicao: str(q.instituicao),
    avaliacao: av && avaliacaoValida(av.nivel) ? {
      nivel: av.nivel, justificativa: str(av.justificativa), observacao: str(av.observacao),
      atualizadoEm: str(av.atualizadoEm), atualizadoPor: str(av.atualizadoPor),
    } : null,
    projecao: pr && Number.isSafeInteger(pr.minCentavos) && Number.isSafeInteger(pr.maxCentavos) ? {
      minCentavos: pr.minCentavos as number, maxCentavos: pr.maxCentavos as number, periodo: str(pr.periodo),
      comentario: str(pr.comentario), atualizadoEm: str(pr.atualizadoEm), atualizadoPor: str(pr.atualizadoPor),
    } : null,
  }
}

/** Lê o acompanhamento de um contrato. A autorização (dono ou equipe) é feita por quem chama. */
export async function lerAcompanhamento(id: string, contrato: ContratoPosVenda & Record<string, unknown>, limite = 100): Promise<DadosAcompanhamento> {
  const ref = contratosPosVenda().doc(id)
  const inclusos = servicosInclusos(contrato.servico)
  const [mov, neg] = await Promise.all([
    inclusos.includes('juridico') ? ref.collection('andamentos').orderBy('em', 'desc').limit(limite).get() : null,
    inclusos.includes('quitacao') ? ref.collection('negociacoes').orderBy('data', 'desc').limit(limite).get() : null,
  ])
  const juridicos = new Set(['processo', 'restricao', 'busca_apreensao', 'encaminhamento', 'consulta', 'nova_acao', 'defesa', 'peticao', 'audiencia', 'baixa'])
  return {
    monitoramento: inclusos.includes('juridico') ? lerMonitoramento(contrato.monitoramento) : null,
    movimentacoes: mov?.docs.filter((d) => juridicos.has(str(d.get('tipo')))).map((d) => ({
      id: d.id, tipo: str(d.get('tipo')), texto: str(d.get('texto')), em: str(d.get('em')), responsavel: str(d.get('responsavel')),
      fonte: str(d.get('fonte')), relevancia: str(d.get('relevancia')),
      nivel: situacaoMovimentacaoValida(d.get('nivel')) ? String(d.get('nivel')) : 'informativo',
      status: str(d.get('status')), providencia: str(d.get('providencia')), anexo: lerAnexo(d.get('anexo')),
      revisoes: ((d.get('revisoes') as { em?: unknown; por?: unknown }[] | undefined) ?? []).map((r) => ({ em: str(r.em), por: str(r.por) })),
    })) ?? [],
    quitacao: inclusos.includes('quitacao') ? lerPainelQuitacao(contrato.quitacao) : null,
    negociacoes: neg?.docs.map((d) => ({
      id: d.id, data: str(d.get('data')), valorCentavos: Number(d.get('valorCentavos')) || 0, instituicao: str(d.get('instituicao')),
      validade: str(d.get('validade')), responsavel: str(d.get('responsavel')), observacoes: str(d.get('observacoes')),
      anexo: lerAnexo(d.get('anexo')), registradoEm: str(d.get('registradoEm')),
    })) ?? [],
  }
}

/** Visão do cliente: só o próprio contrato ativo, com a venda ainda vinculada ao mesmo comprador. */
export async function acompanhamentoDoCliente(id: string, documento: string) {
  const contrato = (await contratosPosVenda().doc(id).get()).data() as (ContratoPosVenda & Record<string, unknown>) | undefined
  if (!contrato || contrato.documento !== documento || contrato.situacao !== 'ativo') return null
  const venda = vendaPosVenda((await veiculosPosVenda().doc(contrato.veiculoId).get()).data())
  if (venda?.vinculo !== contrato.vinculo) return null
  const dados = await lerAcompanhamento(id, contrato)
  return {
    id, servico: contrato.servico, veiculo: venda.nome, placa: venda.placa,
    ...dados,
    movimentacoes: dados.movimentacoes.map((m) => ({ ...m, anexo: anexoPublico(m.anexo) })),
    negociacoes: dados.negociacoes.map((n) => ({ ...n, anexo: anexoPublico(n.anexo) })),
  }
}

/** Caminho do anexo só se pertencer ao contrato e ao registro pedidos (cliente: dono do contrato ativo). */
export async function anexoDoCliente(contratoId: string, documento: string, tipo: 'mov' | 'neg', registroId: string) {
  const contrato = (await contratosPosVenda().doc(contratoId).get()).data() as ContratoPosVenda | undefined
  if (!contrato || contrato.documento !== documento || contrato.situacao !== 'ativo') return null
  const venda = vendaPosVenda((await veiculosPosVenda().doc(contrato.veiculoId).get()).data())
  if (venda?.vinculo !== contrato.vinculo) return null
  const sub = tipo === 'mov' ? 'andamentos' : 'negociacoes'
  const anexo = lerAnexo((await contratosPosVenda().doc(contratoId).collection(sub).doc(registroId).get()).get('anexo'))
  if (!anexo || !anexo.path.startsWith(`pos-venda/${contratoId}/`)) return null
  return anexo
}

export async function enviarAnexo(contratoId: string, arquivo: File, contentType: string, nomeSeguro: string): Promise<AnexoAcompanhamento> {
  const path = `pos-venda/${contratoId}/${crypto.randomUUID()}-${nomeSeguro}`
  await adminStorage.bucket().file(path).save(Buffer.from(await arquivo.arrayBuffer()), { contentType, resumable: false })
  return { path, nome: arquivo.name.slice(0, 120), tamanho: arquivo.size, contentType }
}
