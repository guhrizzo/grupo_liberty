'use server'

import { revalidatePath } from 'next/cache'
import { FieldValue } from 'firebase-admin/firestore'
import { assertPageAccess, hasPageAccess, type SessionUser } from '@/utils/permissions'
import { parseMoney } from '@/utils/masks'
import { avisarMovimentacaoJuridica, avisarNovaCondicaoQuitacao } from '@/utils/pos-venda/avisos'
import {
  TIPOS_MOVIMENTACAO, avaliacaoValida, dataHoraIso, dataIsoValida, nomeAnexoSeguro, riscoValido,
  situacaoMovimentacaoValida, validarAnexo,
} from '@/utils/pos-venda/acompanhamento-modelo'
import { enviarAnexo } from '@/utils/pos-venda/acompanhamento'
import { idPosVendaValido, servicosInclusos, type ContratoPosVenda } from '@/utils/pos-venda/modelo'
import { contratosPosVenda, veiculosPosVenda } from '@/utils/pos-venda/repositorio'
import { vendaPosVenda } from '@/utils/pos-venda/vinculo'

type Resposta = { erro?: string; sucesso?: true }
const texto = (form: FormData, chave: string) => String(form.get(chave) ?? '').trim()
const quem = (u: SessionUser) => u.name || u.email || u.uid

function atualizarPaginas() {
  revalidatePath('/dashboard/pos-venda')
  revalidatePath('/area-do-cliente/pos-venda', 'layout')
}

/** Equipe com acesso ao Pós-venda e à área do serviço; o contrato precisa estar ativo e com a venda vinculada. */
async function autorizar(id: string, servico: 'juridico' | 'quitacao') {
  const usuario = await assertPageAccess('pos_venda')
  if (!idPosVendaValido(id)) return { erro: 'Contrato inválido.' } as const
  if (!hasPageAccess(usuario, servico === 'juridico' ? 'juridico' : 'veiculos')) return { erro: 'Acesso negado a este serviço.' } as const
  const contrato = (await contratosPosVenda().doc(id).get()).data() as ContratoPosVenda | undefined
  if (contrato?.situacao !== 'ativo' || !servicosInclusos(contrato.servico).includes(servico)) {
    return { erro: 'O serviço não está ativo para este contrato.' } as const
  }
  const venda = vendaPosVenda((await veiculosPosVenda().doc(contrato.veiculoId).get()).data())
  if (venda?.vinculo !== contrato.vinculo) return { erro: 'O vínculo da venda mudou.' } as const
  return { usuario, contrato } as const
}

async function lerArquivo(form: FormData, contratoId: string) {
  const arquivo = form.get('anexo')
  if (!(arquivo instanceof File) || arquivo.size === 0) return { anexo: undefined } as const
  const valido = validarAnexo(arquivo.name, arquivo.size)
  if (!valido) return { erro: 'Anexe um PDF, PNG ou JPG de até 10 MB.' } as const
  return { anexo: await enviarAnexo(contratoId, arquivo, valido.contentType, nomeAnexoSeguro(arquivo.name)) } as const
}

export async function salvarMonitoramento(id: string, form: FormData): Promise<Resposta> {
  const a = await autorizar(id, 'juridico')
  if ('erro' in a) return a
  const risco = texto(form, 'risco')
  const justificativa = texto(form, 'justificativa')
  const situacao = texto(form, 'situacao')
  const ultimaConsulta = dataHoraIso(texto(form, 'ultimaConsulta'))
  const proximaVerificacao = texto(form, 'proximaVerificacao')
  if (!riscoValido(risco) || !justificativa || justificativa.length > 800 || situacao.length > 120 ||
    !ultimaConsulta || (proximaVerificacao && !dataIsoValida(proximaVerificacao))) {
    return { erro: 'Informe o risco, a justificativa (até 800 caracteres) e datas válidas.' }
  }
  await contratosPosVenda().doc(id).update({
    monitoramento: { risco, justificativa, situacao, ultimaConsulta, proximaVerificacao, atualizadoEm: new Date().toISOString(), atualizadoPor: quem(a.usuario) },
  })
  atualizarPaginas()
  return { sucesso: true }
}

/** Cria (movId vazio) ou edita uma movimentação, guardando quem alterou e o texto anterior. */
export async function salvarMovimentacao(id: string, movId: string, form: FormData): Promise<Resposta> {
  const a = await autorizar(id, 'juridico')
  if ('erro' in a) return a
  const tipo = texto(form, 'tipo')
  const descricao = texto(form, 'texto')
  const nivel = texto(form, 'nivel')
  const relevancia = texto(form, 'relevancia')
  const em = dataHoraIso(texto(form, 'em'))
  const dados = {
    fonte: texto(form, 'fonte'), status: texto(form, 'status'), providencia: texto(form, 'providencia'), responsavel: texto(form, 'responsavel'),
  }
  if (!TIPOS_MOVIMENTACAO.some((t) => t.id === tipo) || !descricao || descricao.length > 2000 || !situacaoMovimentacaoValida(nivel) ||
    !['baixa', 'media', 'alta'].includes(relevancia) || !em || dados.fonte.length > 160 || dados.status.length > 120 ||
    dados.providencia.length > 1200 || dados.responsavel.length > 120) {
    return { erro: 'Confira o tipo, a descrição, a situação, a relevância e a data.' }
  }
  if (movId && !idPosVendaValido(movId)) return { erro: 'Registro inválido.' }
  const arquivo = await lerArquivo(form, id)
  if ('erro' in arquivo) return arquivo

  const ref = contratosPosVenda().doc(id).collection('andamentos')
  const doc = movId ? ref.doc(movId) : ref.doc()
  const atual = await doc.get()
  if (movId && !atual.exists) return { erro: 'Registro não encontrado.' }
  const campos = { tipo, texto: descricao, nivel, relevancia, em, ...dados, ...(arquivo.anexo ? { anexo: arquivo.anexo } : {}) }
  if (movId) {
    const anterior = { tipo: atual.get('tipo'), texto: atual.get('texto'), nivel: atual.get('nivel') ?? null, status: atual.get('status') ?? '', providencia: atual.get('providencia') ?? '' }
    await doc.update({
      ...campos,
      revisoes: FieldValue.arrayUnion({ em: new Date().toISOString(), por: quem(a.usuario), anterior }),
    })
  } else {
    await doc.create({ ...campos, publicadoPorUid: a.usuario.uid, publicadoPor: quem(a.usuario), registradoEm: new Date().toISOString() })
    await avisarMovimentacaoJuridica(doc.id, a.contrato)
  }
  atualizarPaginas()
  return { sucesso: true }
}

export async function salvarPainelQuitacao(id: string, form: FormData): Promise<Resposta> {
  const a = await autorizar(id, 'quitacao')
  if ('erro' in a) return a
  const bruto = texto(form, 'valorInicial')
  const centavos = bruto ? Math.round(parseMoney(bruto) * 100) : null
  const instituicao = texto(form, 'instituicao')
  if ((centavos !== null && (!Number.isSafeInteger(centavos) || centavos <= 0)) || instituicao.length > 120) {
    return { erro: 'Informe um valor inicial válido e a instituição financeira.' }
  }
  await contratosPosVenda().doc(id).update({ 'quitacao.valorInicialCentavos': centavos, 'quitacao.instituicao': instituicao })
  atualizarPaginas()
  return { sucesso: true }
}

/** Cria (negId vazio) ou corrige uma proposta. Propostas nunca são apagadas. */
export async function salvarNegociacao(id: string, negId: string, form: FormData): Promise<Resposta> {
  const a = await autorizar(id, 'quitacao')
  if ('erro' in a) return a
  const data = texto(form, 'data')
  const validade = texto(form, 'validade')
  const valorCentavos = Math.round(parseMoney(texto(form, 'valor')) * 100)
  const dados = { instituicao: texto(form, 'instituicao'), responsavel: texto(form, 'responsavel'), observacoes: texto(form, 'observacoes') }
  if (!dataIsoValida(data) || (validade && !dataIsoValida(validade)) || !Number.isSafeInteger(valorCentavos) || valorCentavos <= 0 ||
    !dados.instituicao || dados.instituicao.length > 120 || dados.responsavel.length > 120 || dados.observacoes.length > 1200) {
    return { erro: 'Informe a data, o valor e a instituição financeira.' }
  }
  if (negId && !idPosVendaValido(negId)) return { erro: 'Registro inválido.' }
  const arquivo = await lerArquivo(form, id)
  if ('erro' in arquivo) return arquivo

  const ref = contratosPosVenda().doc(id).collection('negociacoes')
  const doc = negId ? ref.doc(negId) : ref.doc()
  const atual = await doc.get()
  if (negId && !atual.exists) return { erro: 'Registro não encontrado.' }
  const campos = { data, validade, valorCentavos, ...dados, ...(arquivo.anexo ? { anexo: arquivo.anexo } : {}) }
  if (negId) {
    await doc.update({
      ...campos,
      revisoes: FieldValue.arrayUnion({ em: new Date().toISOString(), por: quem(a.usuario), anterior: { valorCentavos: atual.get('valorCentavos'), data: atual.get('data'), validade: atual.get('validade') ?? '' } }),
    })
  } else {
    await doc.create({ ...campos, registradoEm: new Date().toISOString(), registradoPor: quem(a.usuario) })
    await avisarNovaCondicaoQuitacao(doc.id, a.contrato)
  }
  atualizarPaginas()
  return { sucesso: true }
}

export async function salvarProjecao(id: string, form: FormData): Promise<Resposta> {
  const a = await autorizar(id, 'quitacao')
  if ('erro' in a) return a
  const min = Math.round(parseMoney(texto(form, 'minimo')) * 100)
  const max = Math.round(parseMoney(texto(form, 'maximo')) * 100)
  const periodo = texto(form, 'periodo')
  const comentario = texto(form, 'comentario')
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min <= 0 || max < min || !periodo || periodo.length > 80 || comentario.length > 1200) {
    return { erro: 'Informe a faixa estimada (mínimo até máximo) e o período.' }
  }
  await contratosPosVenda().doc(id).update({
    'quitacao.projecao': { minCentavos: min, maxCentavos: max, periodo, comentario, atualizadoEm: new Date().toISOString(), atualizadoPor: quem(a.usuario) },
  })
  atualizarPaginas()
  return { sucesso: true }
}

export async function salvarAvaliacao(id: string, form: FormData): Promise<Resposta> {
  const a = await autorizar(id, 'quitacao')
  if ('erro' in a) return a
  const nivel = texto(form, 'nivel')
  const justificativa = texto(form, 'justificativa')
  const observacao = texto(form, 'observacao')
  if (!avaliacaoValida(nivel) || !justificativa || justificativa.length > 800 || observacao.length > 1200) {
    return { erro: 'Informe a avaliação e a justificativa.' }
  }
  await contratosPosVenda().doc(id).update({
    'quitacao.avaliacao': { nivel, justificativa, observacao, atualizadoEm: new Date().toISOString(), atualizadoPor: quem(a.usuario) },
  })
  atualizarPaginas()
  return { sucesso: true }
}
