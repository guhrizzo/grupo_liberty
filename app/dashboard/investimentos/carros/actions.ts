'use server'

import { revalidatePath } from 'next/cache'
import { assertPageAccess } from '@/utils/permissions'
import { adminStorage } from '@/utils/firebase/admin'
import { converterFotoParaWebp, FOTO_CACHE_CONTROL } from '@/utils/veiculos/foto-webp'
import { alterarSituacaoCarro, atualizarCarro, cadastrarCarro, carrosInvestimento, excluirCarro, marcarReembolsoFeito, marcarResgatePago } from '@/utils/investimentos/carros'
import { percentualParaBp, prazoEstimadoValido, type CarroInvestimento, type SituacaoCarro } from '@/utils/investimentos/carros-modelo'
import { centavosInvestimento, idInvestimentoValido } from '@/utils/investimentos/modelo'

const texto = (form: FormData, chave: string) => String(form.get(chave) ?? '').trim()
const atualizar = () => { revalidatePath('/dashboard/investimentos/carros'); revalidatePath('/area-do-cliente/investimentos') }

const MAX_FOTOS = 20
const MAX_BYTES = 10 * 1024 * 1024

async function enviarFotos(arquivos: File[]) {
  const bucket = adminStorage.bucket()
  const urls: string[] = []
  for (const arquivo of arquivos) {
    const buffer = await converterFotoParaWebp(Buffer.from(await arquivo.arrayBuffer()))
    const ref = bucket.file(`investimentos/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`)
    await ref.save(buffer, { metadata: { contentType: 'image/webp', cacheControl: FOTO_CACHE_CONTROL } })
    await ref.makePublic()
    urls.push(ref.publicUrl())
  }
  return urls
}

export async function salvarCarroInvestimento(form: FormData) {
  const usuario = await assertPageAccess('investimentos')
  const nome = texto(form, 'nome')
  const placa = texto(form, 'placa').toUpperCase()
  const prazo = Number(texto(form, 'prazo'))
  const meta = centavosInvestimento(texto(form, 'meta'))
  const minimo = centavosInvestimento(texto(form, 'minimo'))
  const taxa = (campo: string) => percentualParaBp(texto(form, campo))
  const taxas = { primeira: { d30: taxa('primeira30'), venda: taxa('primeiraVenda') }, demais: { d30: taxa('demais30'), venda: taxa('demaisVenda') } }
  const bps = [taxas.primeira.d30, taxas.primeira.venda, taxas.demais.d30, taxas.demais.venda]
  const fotos = form.getAll('fotos').filter((f): f is File => f instanceof File && f.size > 0)
  if (nome.length < 2 || nome.length > 100 || placa.length > 10 || !prazoEstimadoValido(prazo) || !meta || !minimo || meta <= 0 || minimo <= 0 || minimo > meta || bps.some((b) => b === null)) {
    return { erro: 'Confira o nome, o prazo estimado (1 a 365 dias), a meta, o mínimo (até a meta) e os percentuais.' }
  }
  if (fotos.length < 1 || fotos.length > MAX_FOTOS || fotos.some((f) => !f.type.startsWith('image/') || f.size > MAX_BYTES)) {
    return { erro: `Envie de 1 a ${MAX_FOTOS} fotos (imagens de até 10 MB).` }
  }
  try {
    const urls = await enviarFotos(fotos)
    const resposta = await cadastrarCarro({ nome, placa, prazoEstimadoDias: prazo, fotos: urls, metaCentavos: meta, minimoCentavos: minimo, taxas: taxas as never, uid: usuario.uid })
    atualizar()
    return resposta
  } catch {
    return { erro: 'Não foi possível enviar as fotos ou salvar o carro. Tente novamente.' }
  }
}

/** Caminho do objeto no bucket a partir da URL pública, só para arquivos desta funcionalidade. */
function caminhoDaFoto(url: string) {
  try {
    const caminho = decodeURIComponent(new URL(url).pathname)
    const i = caminho.indexOf('/investimentos/')
    return i >= 0 ? caminho.slice(i + 1) : null
  } catch { return null }
}

async function apagarFotos(urls: string[]) {
  for (const url of urls) {
    const caminho = caminhoDaFoto(url)
    if (caminho) await adminStorage.bucket().file(caminho).delete({ ignoreNotFound: true }).catch(() => {})
  }
}

/** Edita dados, taxas e fotos. `ordemFotos` é a ordem final: fotos já salvas (por URL) e novas (na ordem do envio). */
export async function editarCarroInvestimento(id: string, form: FormData) {
  await assertPageAccess('investimentos')
  if (!idInvestimentoValido(id)) return { erro: 'Carro inválido.' }
  const nome = texto(form, 'nome')
  const placa = texto(form, 'placa').toUpperCase()
  const prazo = Number(texto(form, 'prazo'))
  const meta = centavosInvestimento(texto(form, 'meta'))
  const minimo = centavosInvestimento(texto(form, 'minimo'))
  const taxa = (campo: string) => percentualParaBp(texto(form, campo))
  const taxas = { primeira: { d30: taxa('primeira30'), venda: taxa('primeiraVenda') }, demais: { d30: taxa('demais30'), venda: taxa('demaisVenda') } }
  const bps = [taxas.primeira.d30, taxas.primeira.venda, taxas.demais.d30, taxas.demais.venda]
  if (nome.length < 2 || nome.length > 100 || placa.length > 10 || !prazoEstimadoValido(prazo) || !meta || !minimo || meta <= 0 || minimo <= 0 || minimo > meta || bps.some((b) => b === null)) {
    return { erro: 'Confira o nome, o prazo estimado (1 a 365 dias), a meta, o mínimo (até a meta) e os percentuais.' }
  }
  let ordem: ({ t: 'u'; v: string } | { t: 'n' })[]
  try { ordem = JSON.parse(texto(form, 'ordemFotos')) } catch { return { erro: 'Ordem das fotos inválida.' } }
  const novas = form.getAll('fotos').filter((f): f is File => f instanceof File && f.size > 0)
  if (!Array.isArray(ordem) || ordem.length < 1 || ordem.length > MAX_FOTOS || ordem.filter((o) => o.t === 'n').length !== novas.length ||
    novas.some((f) => !f.type.startsWith('image/') || f.size > MAX_BYTES)) {
    return { erro: `O carro precisa ter de 1 a ${MAX_FOTOS} fotos (imagens de até 10 MB).` }
  }
  const atual = (await carrosInvestimento().doc(id).get()).data() as CarroInvestimento | undefined
  if (!atual) return { erro: 'Carro não encontrado.' }
  const existentes = new Set(atual.fotos?.length ? atual.fotos : atual.foto ? [atual.foto] : [])
  if (ordem.some((o) => o.t === 'u' && !existentes.has(o.v))) return { erro: 'Foto inválida. Atualize a página e tente de novo.' }

  let enviadas: string[] = []
  try {
    enviadas = await enviarFotos(novas)
    let proxima = 0
    const finais = ordem.map((o) => (o.t === 'u' ? o.v : enviadas[proxima++]))
    const resposta = await atualizarCarro(id, { nome, placa, prazoEstimadoDias: prazo, fotos: finais, metaCentavos: meta, minimoCentavos: minimo, taxas: taxas as never })
    if (resposta.erro) { await apagarFotos(enviadas); return resposta }
    await apagarFotos([...existentes].filter((url) => !finais.includes(url)))
    atualizar()
    return resposta
  } catch {
    await apagarFotos(enviadas)
    return { erro: 'Não foi possível salvar as alterações. Tente novamente.' }
  }
}

export async function excluirCarroInvestimento(id: string) {
  await assertPageAccess('investimentos')
  if (!idInvestimentoValido(id)) return { erro: 'Carro inválido.' }
  const resposta = await excluirCarro(id)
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
