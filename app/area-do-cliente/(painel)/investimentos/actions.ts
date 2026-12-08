'use server'

import { revalidatePath } from 'next/cache'
import { cancelarAporteCliente, criarAporte, sincronizarAporte } from '@/utils/investimentos/carros'
import { RESGATES, type Resgate } from '@/utils/investimentos/carros-modelo'
import { centavosInvestimento } from '@/utils/investimentos/modelo'
import { clienteComInvestimentos } from '@/utils/investimentos/repositorio'

const idValido = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v)

/** Cria o aporte e devolve o link do Mercado Pago. O valor digitado é validado e a taxa é calculada no servidor. */
export async function investirEmCarro(carroId: string, valor: string, resgate: string) {
  const cliente = await clienteComInvestimentos()
  const centavos = centavosInvestimento(String(valor).trim())
  if (!cliente || !idValido(carroId) || !Object.hasOwn(RESGATES, resgate) || !centavos || centavos <= 0) return { erro: 'Informe um valor e a forma de resgate.' }
  const resposta = await criarAporte({ documento: cliente.documento, nome: cliente.nome, cadastro: cliente.cadastro }, carroId, centavos, resgate as Resgate)
  revalidatePath('/area-do-cliente/investimentos')
  return resposta
}

export async function conferirAporte(id: string) {
  const cliente = await clienteComInvestimentos()
  if (!cliente || !idValido(id)) return { erro: 'Aporte indisponível.' }
  try {
    const resposta = await sincronizarAporte(id, cliente.documento)
    revalidatePath('/area-do-cliente/investimentos')
    return resposta
  } catch {
    return { erro: 'Não foi possível conferir agora. Tente novamente em instantes.' }
  }
}

export async function cancelarAporte(id: string) {
  const cliente = await clienteComInvestimentos()
  if (!cliente || !idValido(id)) return { erro: 'Aporte indisponível.' }
  const resposta = await cancelarAporteCliente(id, cliente.documento)
  revalidatePath('/area-do-cliente/investimentos')
  return resposta
}
