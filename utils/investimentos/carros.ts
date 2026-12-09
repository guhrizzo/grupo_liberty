import 'server-only'
import { FieldValue } from 'firebase-admin/firestore'
import { adminDb } from '@/utils/firebase/admin'
import { URL_SITE } from '@/utils/notificacoes/modelo'
import { mercadoPagoHabilitado, criarPreferenciaMP, pagamentosPorReferenciaMP, type PagamentoMP } from '@/utils/mercadopago/client'
import { clienteComInvestimentos } from './repositorio'
import {
  mascararPlaca, aporteDentroDoLimite, faltaCaptar, prazoDoCarro, retornoDoAporte, reservaExpirada, somarDias, taxaAplicavel, PRAZO_RESGATE_DIAS,
  type AporteCarro, type CarroInvestimento, type Resgate, type Rodada, type SituacaoCarro, type TaxasCarro,
} from './carros-modelo'

export const carrosInvestimento = () => adminDb.collection('investimentos_carros')
export const aportesCarros = () => adminDb.collection('investimentos_aportes')

const urlBase = () => (process.env.NEXT_PUBLIC_SITE_URL || URL_SITE).replace(/\/$/, '')
export const referenciaAporte = (id: string) => `inv_${id}`
const hoje = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const centavos = (valor: unknown) => Math.round(Number(valor) * 100)

/** Cancela um aporte ainda não pago e devolve o valor reservado à meta do carro. */
async function cancelarAporteInterno(id: string, documento?: string) {
  const ref = aportesCarros().doc(id)
  return adminDb.runTransaction(async (tx) => {
    const aporte = (await tx.get(ref)).data() as AporteCarro | undefined
    if (!aporte || (documento && aporte.documento !== documento) || aporte.situacao !== 'aguardando_pagamento') return false
    const carroRef = carrosInvestimento().doc(aporte.carroId)
    const reservado = Number((await tx.get(carroRef)).get('reservadoCentavos') ?? 0)
    tx.update(ref, { situacao: 'cancelado', canceladoEm: new Date().toISOString() })
    tx.update(carroRef, { reservadoCentavos: Math.max(0, reservado - aporte.valorCentavos) })
    return true
  })
}

async function liberarReservasVencidas(carroId: string) {
  const pendentes = await aportesCarros().where('carroId', '==', carroId).where('situacao', '==', 'aguardando_pagamento').get()
  for (const doc of pendentes.docs) if (reservaExpirada((doc.data() as AporteCarro).criadoEm)) await cancelarAporteInterno(doc.id)
}

/** Cria o aporte aguardando pagamento e devolve o link do checkout do Mercado Pago. */
export async function criarAporte(cliente: { documento: string; nome: string; cadastro: { email: string } }, carroId: string, valorCentavos: number, resgate: Resgate) {
  if (!mercadoPagoHabilitado()) return { erro: 'O pagamento online ainda não está disponível. Fale com a equipe Liberty.' }
  await liberarReservasVencidas(carroId)
  const ref = aportesCarros().doc()
  const carroRef = carrosInvestimento().doc(carroId)
  const erro = await adminDb.runTransaction(async (tx) => {
    const carro = (await tx.get(carroRef)).data() as CarroInvestimento | undefined
    if (carro?.situacao !== 'captando') return 'Este carro não está recebendo aportes.'
    if (!aporteDentroDoLimite(carro, valorCentavos)) return 'Valor fora do permitido. Confira o mínimo e o quanto ainda falta captar.'
    const aporte: AporteCarro = {
      documento: cliente.documento, nomeCliente: cliente.nome, carroId, carroNome: carro.nome,
      valorCentavos, resgate, situacao: 'aguardando_pagamento', criadoEm: new Date().toISOString(),
    }
    tx.create(ref, aporte)
    tx.update(carroRef, { reservadoCentavos: carro.reservadoCentavos + valorCentavos })
    return null
  })
  if (erro) return { erro }
  try {
    const carro = (await carroRef.get()).data() as CarroInvestimento
    const pref = await criarPreferenciaMP({
      referencia: referenciaAporte(ref.id), titulo: `Aporte · ${carro.nome}`, valor: valorCentavos / 100, email: cliente.cadastro.email,
      urlRetorno: `${urlBase()}/area-do-cliente/investimentos?aporte=${ref.id}`, urlNotificacao: `${urlBase()}/api/mercadopago/webhook`,
    })
    await ref.update({ 'mp.preferenceId': pref.id, 'mp.initPoint': pref.init_point })
    return { url: pref.init_point }
  } catch {
    await cancelarAporteInterno(ref.id)
    return { erro: 'Não foi possível abrir o pagamento agora. Tente novamente em instantes.' }
  }
}

async function ativarAporte(id: string, pagamento: PagamentoMP) {
  const ref = aportesCarros().doc(id)
  const previo = (await ref.get()).data() as AporteCarro | undefined
  if (!previo) return
  // Primeira rodada = primeiro aporte confirmado do investidor.
  const anteriores = await aportesCarros().where('documento', '==', previo.documento).where('situacao', 'in', ['ativo', 'pago']).limit(1).get()
  const rodada: Rodada = anteriores.empty ? 'primeira' : 'demais'
  await adminDb.runTransaction(async (tx) => {
    const aporte = (await tx.get(ref)).data() as AporteCarro | undefined
    if (!aporte || aporte.situacao === 'ativo' || aporte.situacao === 'pago') return
    if (aporte.situacao === 'cancelado') {
      tx.update(ref, { reembolsoPendente: true, 'mp.paymentId': String(pagamento.id) })
      return
    }
    const carroRef = carrosInvestimento().doc(aporte.carroId)
    const carro = (await tx.get(carroRef)).data() as CarroInvestimento | undefined
    if (!carro) return
    const taxaBp = taxaAplicavel(carro.taxas, rodada, aporte.resgate)
    const agora = new Date().toISOString()
    tx.update(ref, {
      situacao: 'ativo', rodada, taxaBp, retornoCentavos: retornoDoAporte(aporte.valorCentavos, taxaBp), ativadoEm: agora,
      ...(aporte.resgate === 'd30' ? { resgateEm: somarDias(agora, PRAZO_RESGATE_DIAS) } : {}), 'mp.paymentId': String(pagamento.id),
    })
    tx.update(carroRef, {
      captadoCentavos: carro.captadoCentavos + aporte.valorCentavos,
      reservadoCentavos: Math.max(0, carro.reservadoCentavos - aporte.valorCentavos),
    })
  })
}

async function aplicarPagamento(id: string, p: PagamentoMP) {
  const aporte = (await aportesCarros().doc(id).get()).data() as AporteCarro | undefined
  if (!aporte || p.status !== 'approved' || p.currency_id !== 'BRL' || centavos(p.transaction_amount) !== aporte.valorCentavos) return
  await ativarAporte(id, p)
}

/** Webhook de pagamento com referência `inv_<id>`. */
export async function tratarPagamentoInvestimento(p: PagamentoMP) {
  const id = String(p.external_reference ?? '').replace(/^inv_/, '')
  if (/^[A-Za-z0-9]{1,64}$/.test(id)) await aplicarPagamento(id, p)
}

/** Confere no Mercado Pago (volta do checkout ou botão do portal). */
export async function sincronizarAporte(id: string, documento: string) {
  const aporte = (await aportesCarros().doc(id).get()).data() as AporteCarro | undefined
  if (aporte?.documento !== documento) return { erro: 'Aporte indisponível.' }
  for (const p of await pagamentosPorReferenciaMP(referenciaAporte(id))) await aplicarPagamento(id, p)
  return { sucesso: true }
}

export async function cancelarAporteCliente(id: string, documento: string) {
  return (await cancelarAporteInterno(id, documento)) ? { sucesso: true } : { erro: 'Só é possível cancelar aportes aguardando pagamento.' }
}

/** Carros abertos, aportes do cliente e a rodada (taxa) que vale para o próximo aporte dele. */
export async function carregarCarrosCliente() {
  const cliente = await clienteComInvestimentos()
  if (!cliente) return null
  const [carros, meus] = await Promise.all([
    carrosInvestimento().get(),
    aportesCarros().where('documento', '==', cliente.documento).get(),
  ])
  const porId = new Map(carros.docs.map((d) => [d.id, d.data() as CarroInvestimento]))
  const aportes = meus.docs.map((d) => ({ id: d.id, ...(d.data() as AporteCarro) }))
    .filter((a) => !(a.situacao === 'aguardando_pagamento' && reservaExpirada(a.criadoEm)))
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
    .map((a) => ({
      id: a.id, carroId: a.carroId, carroNome: a.carroNome, valorCentavos: a.valorCentavos, resgate: a.resgate, situacao: a.situacao,
      criadoEm: a.criadoEm, prazoEstimadoDias: prazoDoCarro(porId.get(a.carroId) ?? {}), taxaBp: a.taxaBp, retornoCentavos: a.retornoCentavos, resgateEm: a.resgateEm, carroVendido: porId.get(a.carroId)?.situacao === 'vendido',
      pendentePagamento: a.situacao === 'aguardando_pagamento',
    }))
  const rodada: Rodada = aportes.some((a) => a.situacao === 'ativo' || a.situacao === 'pago') ? 'demais' : 'primeira'
  return {
    rodada,
    carros: carros.docs.map((d) => ({ id: d.id, ...(d.data() as CarroInvestimento) })).filter((c) => c.situacao === 'captando')
      .map((c) => ({
        id: c.id, nome: c.nome, placa: mascararPlaca(c.placa), foto: c.foto, fotos: c.fotos?.length ? c.fotos : c.foto ? [c.foto] : [], metaCentavos: c.metaCentavos, minimoCentavos: c.minimoCentavos,
        captadoCentavos: c.captadoCentavos + c.reservadoCentavos, faltaCentavos: faltaCaptar(c), taxas: c.taxas, prazoEstimadoDias: prazoDoCarro(c),
      })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    aportes,
  }
}

/** Vitrine pública: carros abertos para aporte, sem nada do investidor (placa mascarada, sem aportes). */
export async function carregarVitrineInvestimentos() {
  const carros = await carrosInvestimento().where('situacao', '==', 'captando').get()
  return carros.docs.map((d) => ({ id: d.id, ...(d.data() as CarroInvestimento) }))
    .map((c) => ({
      id: c.id, nome: c.nome, placa: mascararPlaca(c.placa), foto: c.foto ?? c.fotos?.[0] ?? null,
      fotos: c.fotos?.length ? c.fotos : c.foto ? [c.foto] : [],
      metaCentavos: c.metaCentavos, minimoCentavos: c.minimoCentavos, captadoCentavos: c.captadoCentavos + c.reservadoCentavos,
      faltaCentavos: faltaCaptar(c), taxas: c.taxas.primeira, prazoEstimadoDias: prazoDoCarro(c),
    }))
    .filter((c) => c.faltaCentavos > 0)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

// ---------- Painel interno ----------

export async function carregarCarrosInternos() {
  const [carros, aportes] = await Promise.all([carrosInvestimento().get(), aportesCarros().get()])
  return {
    carros: carros.docs.map((d) => ({ id: d.id, ...(d.data() as CarroInvestimento) })).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)),
    aportes: aportes.docs.map((d) => ({ id: d.id, ...(d.data() as AporteCarro) }))
      .filter((a) => a.situacao !== 'cancelado' || a.reembolsoPendente)
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)),
  }
}

export async function cadastrarCarro(input: { nome: string; placa: string; prazoEstimadoDias: number; fotos: string[]; metaCentavos: number; minimoCentavos: number; taxas: TaxasCarro; uid: string }) {
  const carro: CarroInvestimento = {
    nome: input.nome, ...(input.placa ? { placa: input.placa } : {}), foto: input.fotos[0] ?? null, fotos: input.fotos, prazoEstimadoDias: input.prazoEstimadoDias,
    metaCentavos: input.metaCentavos, minimoCentavos: input.minimoCentavos,
    captadoCentavos: 0, reservadoCentavos: 0, taxas: input.taxas, situacao: 'captando', criadoEm: new Date().toISOString(),
  }
  await carrosInvestimento().add({ ...carro, criadoPorUid: input.uid })
  return { sucesso: true as const, erro: undefined }
}

/** Edita os dados do carro. Aportes já confirmados mantêm a taxa de quando foram pagos; mudanças valem para os próximos. */
export async function atualizarCarro(id: string, patch: { nome: string; placa: string; prazoEstimadoDias: number; fotos: string[]; metaCentavos: number; minimoCentavos: number; taxas: TaxasCarro }) {
  const ref = carrosInvestimento().doc(id)
  return adminDb.runTransaction(async (tx) => {
    const carro = (await tx.get(ref)).data() as CarroInvestimento | undefined
    if (!carro) return { erro: 'Carro não encontrado.' }
    if (patch.metaCentavos < carro.captadoCentavos + carro.reservadoCentavos) {
      return { erro: 'A meta não pode ser menor que o valor já captado ou aguardando pagamento.' }
    }
    tx.update(ref, {
      nome: patch.nome, placa: patch.placa ? patch.placa : FieldValue.delete(), prazoEstimadoDias: patch.prazoEstimadoDias,
      fotos: patch.fotos, foto: patch.fotos[0] ?? null, metaCentavos: patch.metaCentavos, minimoCentavos: patch.minimoCentavos, taxas: patch.taxas,
      atualizadoEm: new Date().toISOString(),
    })
    // Nome do carro registrado nos aportes existentes não muda: é o que o investidor viu ao pagar.
    return { sucesso: true as const, erro: undefined }
  })
}

/** Exclui um carro que nunca recebeu aporte (cadastro errado). */
export async function excluirCarro(id: string) {
  const aportes = await aportesCarros().where('carroId', '==', id).limit(1).get()
  if (!aportes.empty) return { erro: 'Este carro já tem aportes e não pode ser excluído. Feche a captação.' }
  await carrosInvestimento().doc(id).delete()
  return { sucesso: true }
}

export async function alterarSituacaoCarro(id: string, situacao: SituacaoCarro) {
  const ref = carrosInvestimento().doc(id)
  const carro = (await ref.get()).data() as CarroInvestimento | undefined
  if (!carro || carro.situacao === 'vendido') return { erro: 'Carro indisponível.' }
  await ref.update({ situacao, ...(situacao === 'vendido' ? { vendidoEm: new Date().toISOString() } : {}) })
  return { sucesso: true }
}

/** Marca o resgate como pago: 30 dias exige a data vencida; "na venda" exige o carro vendido. */
export async function marcarResgatePago(id: string, uid: string) {
  const ref = aportesCarros().doc(id)
  return adminDb.runTransaction(async (tx) => {
    const aporte = (await tx.get(ref)).data() as AporteCarro | undefined
    if (aporte?.situacao !== 'ativo') return { erro: 'Aporte não está em andamento.' }
    if (aporte.resgate === 'd30' && (aporte.resgateEm ?? '9999') > hoje()) return { erro: 'O prazo de 30 dias ainda não venceu.' }
    if (aporte.resgate === 'venda') {
      const carro = (await tx.get(carrosInvestimento().doc(aporte.carroId))).data() as CarroInvestimento | undefined
      if (carro?.situacao !== 'vendido') return { erro: 'Marque o carro como vendido antes de pagar este resgate.' }
    }
    tx.update(ref, { situacao: 'pago', pagoEm: new Date().toISOString(), pagoPorUid: uid })
    return { sucesso: true }
  })
}

export async function marcarReembolsoFeito(id: string, uid: string) {
  const ref = aportesCarros().doc(id)
  if (!(await ref.get()).get('reembolsoPendente')) return { erro: 'Nada pendente.' }
  await ref.update({ reembolsoPendente: false, reembolsadoEm: new Date().toISOString(), reembolsadoPorUid: uid })
  return { sucesso: true }
}
