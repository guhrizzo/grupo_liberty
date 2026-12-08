'use server'

import { revalidatePath } from 'next/cache'
import { assertPageAccess } from '@/utils/permissions'
import { alterarSituacaoCarro, cadastrarCarro, marcarReembolsoFeito, marcarResgatePago } from '@/utils/investimentos/carros'
import { percentualParaBp, type SituacaoCarro } from '@/utils/investimentos/carros-modelo'
import { centavosInvestimento, idInvestimentoValido } from '@/utils/investimentos/modelo'

const texto = (form: FormData, chave: string) => String(form.get(chave) ?? '').trim()
const atualizar = () => { revalidatePath('/dashboard/investimentos/carros'); revalidatePath('/area-do-cliente/investimentos') }

export async function salvarCarroInvestimento(form: FormData) {
  const usuario = await assertPageAccess('investimentos')
  const veiculoId = texto(form, 'veiculoId')
  const meta = centavosInvestimento(texto(form, 'meta'))
  const minimo = centavosInvestimento(texto(form, 'minimo'))
  const taxa = (campo: string) => percentualParaBp(texto(form, campo))
  const taxas = { primeira: { d30: taxa('primeira30'), venda: taxa('primeiraVenda') }, demais: { d30: taxa('demais30'), venda: taxa('demaisVenda') } }
  const bps = [taxas.primeira.d30, taxas.primeira.venda, taxas.demais.d30, taxas.demais.venda]
  if (!idInvestimentoValido(veiculoId) || !meta || !minimo || meta <= 0 || minimo <= 0 || minimo > meta || bps.some((b) => b === null)) {
    return { erro: 'Escolha o carro e confira meta, mínimo (até a meta) e os percentuais.' }
  }
  const resposta = await cadastrarCarro({ veiculoId, metaCentavos: meta, minimoCentavos: minimo, taxas: taxas as never, uid: usuario.uid })
  atualizar()
  return resposta
}

export async function situacaoCarroInvestimento(id: string, situacao: string) {
  await assertPageAccess('investimentos')
  if (!idInvestimentoValido(id) || !['captando', 'fechado', 'vendido'].includes(situacao)) return { erro: 'Situação inválida.' }
  const resposta = await alterarSituacaoCarro(id, situacao as SituacaoCarro)
  atualizar()
  return resposta
}

export async function resgatePagoInvestimento(id: string) {
  const usuario = await assertPageAccess('investimentos')
  if (!idInvestimentoValido(id)) return { erro: 'Aporte inválido.' }
  const resposta = await marcarResgatePago(id, usuario.uid)
  atualizar()
  return resposta
}

export async function reembolsoFeitoInvestimento(id: string) {
  const usuario = await assertPageAccess('investimentos')
  if (!idInvestimentoValido(id)) return { erro: 'Aporte inválido.' }
  const resposta = await marcarReembolsoFeito(id, usuario.uid)
  atualizar()
  return resposta
}
