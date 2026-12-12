'use server'

import { chaveComprador } from '@/utils/pos-venda/vinculo'
import { chaveTitularQuitacao, documentoQuitacao } from '@/utils/quitacoes/vinculo'
import { CUSTOS_EXTRAS, type CustoExtraChave } from '@/constants/custos'
import { ehDataValida } from '@/constants/tarefas'
import { CANAIS_AQUISICAO } from '@/utils/veiculos/opcoes'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { adminAuth, adminDb, adminStorage } from '@/utils/firebase/admin'
import { converterFotoParaWebp, FOTO_CACHE_CONTROL } from '@/utils/veiculos/foto-webp'
import { encrypt, decrypt } from '@/utils/crypto'
import { assertPodeGerenciarVeiculos, hasPageAccess } from '@/utils/permissions'
import { buscarInteressadosDoVeiculo } from '@/utils/interesses/casar'
import type { InteressadoResumo } from '../interesses/types'
import { apagarVeiculoCompleto, extractFirebaseStoragePath } from '@/utils/veiculos/apagar'
import { hojeSaoPaulo } from '@/utils/cobrancas/encargos'

// ─── Types ───────────────────────────────────────────────────────────────────

export type LocalizacaoVeiculo = string

interface DebitoItemPersistido {
  chave: string
  valor: number
  label?: string
}

function parseDebitosItens(value: unknown): DebitoItemPersistido[] {
  if (!value) return []
  let raw: unknown = value
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(raw)) return []
  const out: DebitoItemPersistido[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const obj = item as Record<string, unknown>
    const chave = String(obj.chave ?? '').trim()
    const valorNum =
      typeof obj.valor === 'number'
        ? obj.valor
        : obj.valor != null
          ? Number(obj.valor)
          : 0
    if (!chave) continue
    out.push({
      chave,
      valor: Number.isFinite(valorNum) && valorNum > 0 ? valorNum : 0,
      label: obj.label ? String(obj.label) : undefined,
    })
  }
  return out
}

export type DebitoItem = DebitoItemPersistido

/** Lê os "outros custos" (cartório, documentação...) do formulário; inválido/negativo vira null. */
function lerCustosExtras(formData: FormData) {
  const custos = {} as Record<CustoExtraChave, number | null>
  let total = 0
  for (const { chave } of CUSTOS_EXTRAS) {
    const raw = ((formData.get(chave) as string) || '').trim()
    const n = raw ? parseFloat(raw) : NaN
    const valor = Number.isFinite(n) && n > 0 ? n : null
    custos[chave] = valor
    total += valor ?? 0
  }
  return { custos, total }
}

/** Soma dos "outros custos" gravados no veículo. */
function somarCustosExtras(data: Record<string, unknown>): number {
  return CUSTOS_EXTRAS.reduce((acc, { chave }) => acc + (Number(data[chave]) || 0), 0)
}

/**
 * Recalcula e persiste `custoEfetivoTotal` de um veículo:
 * `debitos + precoAquisicao + outros custos + soma das manutenções baixadas do veículo`.
 * É chamado ao salvar o veículo e sempre que uma manutenção dele é criada,
 * editada, baixada, estornada ou removida, para o valor gravado não ficar
 * defasado. Falha em silêncio (loga) — nunca deve quebrar o fluxo que a chamou.
 *
 * "Baixada" = tem objeto `baixa` OU (legado) já tinha `custo > 0` e não está
 * cancelada. O valor é `baixa.valor` quando há baixa, senão o `custo` legado.
 */
/**
 * Data da venda informada à mão (YYYY-MM-DD, não pode ser futura) → ISO ao meio-dia
 * UTC, para o dia não mudar nos fusos. Vazia/ausente → nulo.
 */
function dataVendaParaIso(valor: string | null | undefined): { iso: string | null; error?: string } {
  const v = (valor ?? '').trim()
  if (!v) return { iso: null }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(new Date(`${v}T12:00:00Z`).getTime())) {
    return { iso: null, error: 'Data da venda inválida.' }
  }
  if (v > hojeSaoPaulo()) return { iso: null, error: 'A data da venda não pode ser no futuro.' }
  return { iso: `${v}T12:00:00.000Z` }
}

export async function recalcularCustoEfetivoTotal(veiculoId: string): Promise<void> {
  if (!veiculoId) return
  try {
    const ref = adminDb.collection('veiculos').doc(veiculoId)
    const snap = await ref.get()
    if (!snap.exists) return
    const data = snap.data() || {}
    const base = (data.debitos ?? 0) + (data.precoAquisicao ?? 0) + somarCustosExtras(data)

    const manutSnap = await adminDb
      .collection('manutencoes')
      .where('veiculoId', '==', veiculoId)
      .get()
    let manutencoes = 0
    for (const m of manutSnap.docs) {
      const md = m.data()
      if (md.status === 'cancelada') continue
      const baixa = md.baixa as { valor?: number } | null | undefined
      const custoLegado = typeof md.custo === 'number' ? md.custo : Number(md.custo) || 0
      const baixada = !!baixa || custoLegado > 0
      if (!baixada) continue
      const valor = baixa ? Number(baixa.valor) || 0 : custoLegado
      if (valor > 0) manutencoes += valor
    }

    const total = base + manutencoes || null
    await ref.update({ custoEfetivoTotal: total })
  } catch (error) {
    console.error('Erro ao recalcular custo efetivo total do veículo', veiculoId, error)
  }
}

/**
 * Descriptografa um CPF salvo. Registros gravados antes da criptografia
 * (texto plano, sem o separador ':' do formato 'ivHex:encryptedHex') caem no
 * fallback e retornam o valor bruto, para não quebrar veículos já cadastrados.
 */
function decryptCpfOrRaw(value: string | null | undefined): string {
  if (!value) return ''
  if (!value.includes(':')) return value
  return decrypt(value) || value
}

export interface Veiculo {
  id: string
  marca: string
  modelo: string
  ano: number
  cor: string | null
  quilometragem: number | null
  preco: number | null
  precoComDesconto: number | null
  tabelaFipe: number | null
  cambio: string
  combustivel: string
  placa: string | null
  renavam: string | null
  descricao: string | null
  fotos: string[]
  localizacao: string
  /** Visível no site público. Controlado pelo toggle Público/Privado — todo veículo fica no mesmo estoque. */
  publico: boolean
  /**
   * Instante (ISO) em que foi marcado como vendido, ou `null`. Enquanto
   * preenchido (e dentro de `VENDIDO_TTL_DIAS`), o veículo aparece na seção
   * "Vendidos" do site em vez do estoque; depois o cron `limpar-vendidos`
   * apaga o registro. Vence o `publico` na hora de decidir o que o site mostra.
   */
  vendidoEm: string | null
  /** Quando a venda foi registrada no sistema (a `vendidoEm` pode ser retroativa). Base do prazo de exibição/limpeza. */
  vendidoRegistradoEm: string | null
  /** `true` depois que o prazo de `VENDIDO_TTL_DIAS` venceu: o veículo vai pra Privado (sem sair do histórico de vendas). */
  vendidoOculto?: boolean
  /** Preço pelo qual foi vendido (R$). Gravado ao marcar como vendido; lançado como receita no Financeiro. */
  precoVendaFinal?: number | null
  /** Lucro da venda em % sobre o custo efetivo total (`(venda − custo) / custo`). Interno. */
  lucroVendaPercent?: number | null
  /**
   * Veículo não é da Liberty — entrou pelo fluxo de anúncios de terceiros.
   * Selo exibido só internamente; nunca serializado no payload público.
   */
  terceiro: boolean
  /**
   * Dados do dono/anúncio quando `terceiro === true`. `nome`/`email`/
   * `telefone`/`anuncioId` são internos, nunca vão pro site — `cidade`/
   * `estado` são exceção: aparecem publicamente no anúncio (ver
   * `toPublicVeiculo`).
   */
  terceiroInfo: {
    nome: string
    email: string
    telefone: string
    anuncioId: string
    cidade: string
    estado: string
  } | null
  nomeCliente: string | null
  cpfCliente: string | null
  enderecoCliente: string | null
  cidadeCliente: string | null
  telefoneCliente: string | null
  telefoneAcessoria: string | null
  telefonesAcessoria: string[]
  valorParcela: number | null
  custoAcumulado: number | null
  /** Valor pago para adquirir o veículo. Interno — não usado em cálculos, PDF nem no site. */
  precoAquisicao: number | null
  custoCartorio: number | null
  custoDocumentacao: number | null
  custoSeguro: number | null
  custoOutros: number | null
  /** Data da compra (YYYY-MM-DD). Métricas usam esta data; sem ela, a de cadastro. */
  dataAquisicao: string | null
  /** Por onde o veículo veio (CANAIS_AQUISICAO). Uso interno. */
  canalAquisicao: string | null
  /** Soma interna: total de débitos + preço de aquisição. Derivado — não editável. */
  custoEfetivoTotal: number | null
  debitos: number | null
  /** Débitos detalhados por categoria. Calcula o total que aparece em `debitos`. */
  debitosItens?: Array<{ chave: string; valor: number; label?: string | null }> | null
  parcelasRestantes: number | null
  /** Parcelas em atraso no dia `parcelasAtrasoEm`; o valor atual vem de parcelasAtrasoAtual(). */
  parcelasAtraso?: number | null
  /** Data (YYYY-MM-DD) em que `parcelasAtraso` foi informado. */
  parcelasAtrasoEm?: string | null
  // Financiamento — projeção de quitação
  /** Banco do financiamento (texto livre). Mantido por compat com cadastros antigos. */
  banco: string | null
  /** Código curto do banco (santander/bradesco/itau/bv/caixa/c6/outro). Opcional. */
  bancoCodigo: string | null
  /** Percentual de quitação do banco (0-100). Vem da tabela de bancos. */
  quitacaoPercent: number | null
  /** Percentual de desconto do banco (0-100). Vem da tabela de bancos. */
  descontoPercent: number | null
  /** Lista de CNPJs do banco (copiada da tabela; user pode complementar). */
  bancoCnpjs: string[]
  /** Taxa de juros em % (não fração). */
  taxaJuros: number | null
  /** Em qual periodicidade a taxaJuros foi informada. */
  taxaPeriodicidade: 'mensal' | 'anual' | null
  /** Valor de entrada (R$). */
  valorEntrada: number | null
  // Dados do vendedor
  sellerName: string | null
  sellerCpf: string | null
  sellerBirthDate: string | null
  sellerCity: string | null
  sellerPhone: string | null
  isVehicleInSellersName: boolean | null
  registeredOwnerName: string | null
  created_at: string
  updated_at: string
  created_by: string | null
}

export type VeiculoFieldErrors = {
  marca?: string
  modelo?: string
  ano?: string
  preco?: string
  precoComDesconto?: string
  tabelaFipe?: string
  placa?: string
  renavam?: string
  quilometragem?: string
  nomeCliente?: string
  cpfCliente?: string
  enderecoCliente?: string
  cidadeCliente?: string
  telefoneCliente?: string
  sellerPhone?: string
  telefoneAcessoria?: string
  valorParcela?: string
  custoAcumulado?: string
  precoAquisicao?: string
  custoCartorio?: string
  custoDocumentacao?: string
  custoSeguro?: string
  custoOutros?: string
  dataAquisicao?: string
  debitos?: string
  parcelasRestantes?: string
  parcelasAtraso?: string
  taxaJuros?: string
  valorEntrada?: string
}

export type VeiculoResponse = {
  success?: string
  error?: string
  fieldErrors?: VeiculoFieldErrors
  veiculo?: Veiculo
  /** Clientes com interesse ativo que casam com o veículo recém-cadastrado (só para quem acessa Interesses). */
  interessados?: InteressadoResumo[]
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function getSessionUser() {
  const cookieStore = await cookies()
  const session = cookieStore.get('session')?.value
  if (!session) return null

  try {
    const decodedClaims = await adminAuth.verifySessionCookie(session, true)
    return decodedClaims
  } catch (error) {
    return null
  }
}
// ─── Server Actions ──────────────────────────────────────────────────────────

/**
 * Busca todos os veículos cadastrados.
 */
export async function getVehicles(): Promise<Veiculo[]> {
  try {
    const snapshot = await adminDb.collection('veiculos')
      .orderBy('created_at', 'desc')
      .get()

    const vehicles: Veiculo[] = []
    snapshot.forEach((doc: any) => {
      const data = doc.data()
      const loc = data.localizacao
      const localizacao = loc === 'jau' ? 'Jaú/SP' : loc === 'bauru' ? 'Bauru/SP' : (loc || 'Jaú/SP')
      vehicles.push({
        id: doc.id,
        marca: data.marca,
        modelo: data.modelo,
        ano: data.ano,
        cor: data.cor || null,
        quilometragem: data.quilometragem || null,
        preco: data.preco ?? null,
        precoComDesconto: data.precoComDesconto ?? null,
        tabelaFipe: data.tabelaFipe ?? null,
        cambio: data.cambio,
        combustivel: data.combustivel,
        placa: data.placa || null,
        renavam: data.renavam || null,
        descricao: data.descricao || null,
        fotos: data.fotos || [],
        localizacao,
        // Migração: veículos salvos antes desse campo existir usam a antiga
        // 'finalidade' como fallback — 'venda' (ou ausente) permanece público,
        // 'pessoal' permanece privado, preservando a visibilidade que já tinham.
        publico:
          typeof data.publico === 'boolean' ? data.publico : data.finalidade !== 'pessoal',
        vendidoEm: data.vendidoEm ?? null,
        vendidoRegistradoEm: data.vendidoRegistradoEm ?? null,
        vendidoOculto: data.vendidoOculto === true,
        precoVendaFinal: data.precoVendaFinal ?? null,
        lucroVendaPercent: data.lucroVendaPercent ?? null,
        terceiro: typeof data.terceiro === 'boolean' ? data.terceiro : false,
        terceiroInfo: data.terceiroInfo ?? null,
        nomeCliente: data.nomeCliente || null,
        cpfCliente: decryptCpfOrRaw(data.cpfCliente) || null,
        enderecoCliente: data.enderecoCliente || null,
        cidadeCliente: data.cidadeCliente || null,
        telefoneCliente: data.telefoneCliente || null,
        telefoneAcessoria: data.telefoneAcessoria || null,
        telefonesAcessoria: Array.isArray(data.telefonesAcessoria)
          ? data.telefonesAcessoria
          : data.telefoneAcessoria
            ? [data.telefoneAcessoria]
            : [],
        valorParcela: data.valorParcela ?? null,
        custoAcumulado: data.custoAcumulado ?? null,
        precoAquisicao: data.precoAquisicao ?? null,
        custoCartorio: data.custoCartorio ?? null,
        custoDocumentacao: data.custoDocumentacao ?? null,
        custoSeguro: data.custoSeguro ?? null,
        custoOutros: data.custoOutros ?? null,
        dataAquisicao: data.dataAquisicao ?? null,
        canalAquisicao: data.canalAquisicao ?? null,
        custoEfetivoTotal: data.custoEfetivoTotal ?? null,
        debitos: data.debitos ?? null,
        debitosItens: Array.isArray(data.debitosItens)
          ? (data.debitosItens as Array<{
              chave: string
              valor: number
              label?: string
            }>)
          : null,
        parcelasRestantes: data.parcelasRestantes ?? null,
        parcelasAtraso: data.parcelasAtraso ?? null,
        parcelasAtrasoEm: data.parcelasAtrasoEm ?? null,
        banco: data.banco || null,
        bancoCodigo: data.bancoCodigo || null,
        quitacaoPercent:
          typeof data.quitacaoPercent === 'number' ? data.quitacaoPercent : null,
        descontoPercent:
          typeof data.descontoPercent === 'number' ? data.descontoPercent : null,
        bancoCnpjs: Array.isArray(data.bancoCnpjs) ? (data.bancoCnpjs as string[]) : [],
        taxaJuros: data.taxaJuros ?? null,
        taxaPeriodicidade:
          data.taxaPeriodicidade === 'anual' || data.taxaPeriodicidade === 'mensal'
            ? data.taxaPeriodicidade
            : null,
        valorEntrada: data.valorEntrada ?? null,
        sellerName: data.sellerName || null,
        sellerCpf: decryptCpfOrRaw(data.sellerCpf) || null,
        sellerBirthDate: data.sellerBirthDate || null,
        sellerCity: data.sellerCity || null,
        sellerPhone: data.sellerPhone || null,
        isVehicleInSellersName: data.isVehicleInSellersName ?? null,
        registeredOwnerName: data.registeredOwnerName || null,
        created_at: data.created_at,
        updated_at: data.updated_at,
        created_by: data.created_by || null,
      })
    })

    return vehicles
  } catch (error) {
    console.error('Erro ao buscar veículos:', error)
    return []
  }
}

/**
 * Faz upload das fotos para o Firebase Storage e retorna as URLs públicas.
 */
export async function uploadVehiclePhotos(formData: FormData): Promise<{ urls?: string[]; error?: string }> {
  try {
    await assertPodeGerenciarVeiculos()
  } catch (err: any) {
    return { error: err.message }
  }

  const files = formData.getAll('photos') as File[]
  if (!files.length) return { urls: [] }

  const uploadedUrls: string[] = []
  const bucket = adminStorage.bucket()

  for (const file of files) {
    if (!file.size) continue

    try {
      const original = Buffer.from(await file.arrayBuffer())

      // Converte pra WebP (mais leve). Se o formato não for suportado, sobe o original.
      let buffer: Buffer = original
      let ext = file.name.split('.').pop() || 'jpg'
      let contentType = file.type || 'image/jpeg'
      try {
        buffer = await converterFotoParaWebp(original)
        ext = 'webp'
        contentType = 'image/webp'
      } catch (convErr) {
        console.warn(`Foto "${file.name}" não convertida para WebP, enviando original:`, convErr)
      }

      // Gerar nome único baseado em timestamp + random
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${ext}`
      const fileRef = bucket.file(`fotos/${fileName}`)

      await fileRef.save(buffer, {
        metadata: { contentType, cacheControl: FOTO_CACHE_CONTROL },
      })

      await fileRef.makePublic()
      uploadedUrls.push(fileRef.publicUrl())
    } catch (uploadError: any) {
      console.error('Erro no upload do Firebase:', uploadError)
      return { error: `Falha ao enviar foto "${file.name}": ${uploadError.message}` }
    }
  }

  return { urls: uploadedUrls }
}

/**
 * Cria um veículo no banco de dados.
 */
export async function createVehicle(formData: FormData): Promise<VeiculoResponse> {
  let user: any
  try {
    const res = await assertPodeGerenciarVeiculos()
    user = res
  } catch (err: any) {
    return { error: err.message }
  }

  // Extrair campos
  const marca = ((formData.get('marca') as string) || '').trim().toUpperCase()
  const modelo = ((formData.get('modelo') as string) || '').trim().toUpperCase()
  const anoRaw = (formData.get('ano') as string) || ''
  const ano = parseInt(anoRaw, 10)
  const cor = ((formData.get('cor') as string) || '').trim() || null
  const quilometragemRaw = (formData.get('quilometragem') as string) || ''
  const quilometragem = quilometragemRaw ? parseInt(quilometragemRaw, 10) : null
  const precoRaw = (formData.get('preco') as string) || ''
  const preco = parseFloat(precoRaw)
  const precoComDescontoRaw = (formData.get('precoComDesconto') as string) || ''
  const precoComDescontoParsed = precoComDescontoRaw ? parseFloat(precoComDescontoRaw) : null
  const tabelaFipeRaw = (formData.get('tabelaFipe') as string) || ''
  const tabelaFipe = tabelaFipeRaw ? parseFloat(tabelaFipeRaw) : null
  const cambio = (formData.get('cambio') as string) || 'manual'
  const combustivel = (formData.get('combustivel') as string) || 'flex'
  const placa = ((formData.get('placa') as string) || '').trim().toUpperCase() || null
  const renavam = ((formData.get('renavam') as string) || '').trim() || null
  const descricao = ((formData.get('descricao') as string) || '').trim() || null
  const fotosJson = formData.get('fotos') as string
  const fotos: string[] = fotosJson ? JSON.parse(fotosJson) : []
  const localizacaoRaw = ((formData.get('localizacao') as string) || '').trim()
  const localizacao = localizacaoRaw === 'bauru' ? 'Bauru/SP' : localizacaoRaw === 'jau' ? 'Jaú/SP' : (localizacaoRaw || 'Jaú/SP')
  // Todo veículo fica no mesmo estoque; o seletor Disponível/Vendido/Privado
  // controla se ele aparece no site e onde. `estoqueEstado` é a fonte da
  // verdade; `publico` continua sendo lido como fallback de compat.
  const publicoRaw = formData.get('publico') as string | null
  const estoqueEstadoRaw = ((formData.get('estoqueEstado') as string) || '').trim()
  let publico = publicoRaw !== 'false'
  let vendidoEm: string | null = null
  let vendidoRegistradoEm: string | null = null
  if (estoqueEstadoRaw === 'vendido') {
    publico = true
    const dataVenda = dataVendaParaIso(formData.get('dataVenda') as string | null)
    if (dataVenda.error) return { error: dataVenda.error }
    vendidoRegistradoEm = new Date().toISOString()
    vendidoEm = dataVenda.iso ?? vendidoRegistradoEm
  } else if (estoqueEstadoRaw === 'privado') {
    publico = false
  } else if (estoqueEstadoRaw === 'disponivel') {
    publico = true
  }

  // Campos opcionais de cliente / financiamento
  const nomeCliente = ((formData.get('nomeCliente') as string) || '').trim().toUpperCase()
  const cpfCliente = ((formData.get('cpfCliente') as string) || '').trim()
  const enderecoCliente = ((formData.get('enderecoCliente') as string) || '').trim()
  const cidadeCliente = ((formData.get('cidadeCliente') as string) || '').trim()
  const telefoneCliente = ((formData.get('telefoneCliente') as string) || '').trim()
  const telefonesAcessoria = formData
    .getAll('telefonesAcessoria')
    .map((t) => String(t).trim())
    .filter(Boolean)
  const telefoneLegado = ((formData.get('telefoneAcessoria') as string) || '').trim()
  if (telefonesAcessoria.length === 0 && telefoneLegado) telefonesAcessoria.push(telefoneLegado)
  // Primeiro telefone continua em telefoneAcessoria (compatibilidade com leitores antigos).
  const telefoneAcessoria = telefonesAcessoria[0] ?? ''
  const valorParcelaRaw = (formData.get('valorParcela') as string) || ''
  const valorParcela = valorParcelaRaw ? parseFloat(valorParcelaRaw) : null
  const custoAcumuladoRaw = (formData.get('custoAcumulado') as string) || ''
  const custoAcumulado = custoAcumuladoRaw ? parseFloat(custoAcumuladoRaw) : null
  const precoAquisicaoRaw = (formData.get('precoAquisicao') as string) || ''
  const precoAquisicao = precoAquisicaoRaw ? parseFloat(precoAquisicaoRaw) : null
  const { custos: custosExtras, total: custosExtrasTotal } = lerCustosExtras(formData)
  const dataAquisicao = ((formData.get('dataAquisicao') as string) || '').trim() || null
  const canalRaw = ((formData.get('canalAquisicao') as string) || '').trim()
  const canalAquisicao = CANAIS_AQUISICAO.some((c) => c.value === canalRaw) ? canalRaw : null
  const debitosItens = parseDebitosItens(formData.get('debitosItens'))
  const debitosCalculado = debitosItens.reduce((acc, i) => acc + i.valor, 0)
  const debitosRaw = (formData.get('debitos') as string) || ''
  const debitosManual = debitosRaw ? parseFloat(debitosRaw) : null
  const debitos =
    debitosItens.length > 0
      ? debitosCalculado
      : debitosManual !== null
        ? debitosManual
        : null
  // Custo efetivo total: soma interna de débitos + preço de aquisição. Sempre
  // derivado — o cliente só exibe, o servidor é a fonte da verdade.
  const custoEfetivoTotal = (debitos ?? 0) + (precoAquisicao ?? 0) + custosExtrasTotal || null
  const parcelasRestantesRaw = (formData.get('parcelasRestantes') as string) || ''
  const parcelasRestantes = parcelasRestantesRaw ? parseInt(parcelasRestantesRaw, 10) : null
  const parcelasAtrasoRaw = (formData.get('parcelasAtraso') as string) || ''
  const parcelasAtraso = parcelasAtrasoRaw ? parseInt(parcelasAtrasoRaw, 10) : null
  const parcelasAtrasoEmRaw = ((formData.get('parcelasAtrasoEm') as string) || '').trim()
  // A data é a do preenchimento; se o cliente não mandar (ou mandar lixo), vale hoje.
  const parcelasAtrasoEm =
    parcelasAtraso === null
      ? null
      : /^\d{4}-\d{2}-\d{2}$/.test(parcelasAtrasoEmRaw)
        ? parcelasAtrasoEmRaw
        : new Date().toISOString().slice(0, 10)
  // Financiamento — projeção de quitação
  const bancoRaw = ((formData.get('banco') as string) || '').trim()
  const bancoCodigoRaw = ((formData.get('bancoCodigo') as string) || '').trim().toLowerCase()
  const bancoCodigo = bancoCodigoRaw || null
  const banco = bancoRaw || null
  const quitacaoPercentRaw = ((formData.get('quitacaoPercent') as string) || '').trim().replace(',', '.')
  const quitacaoPercent = quitacaoPercentRaw ? parseFloat(quitacaoPercentRaw) : null
  const descontoPercentRaw = ((formData.get('descontoPercent') as string) || '').trim().replace(',', '.')
  const descontoPercent = descontoPercentRaw ? parseFloat(descontoPercentRaw) : null
  const bancoCnpjsRaw = ((formData.get('bancoCnpjs') as string) || '').trim()
  const bancoCnpjs = bancoCnpjsRaw
    ? bancoCnpjsRaw
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : []
  const taxaJurosRaw = (formData.get('taxaJuros') as string) || ''
  const taxaJuros = taxaJurosRaw ? parseFloat(taxaJurosRaw.replace(',', '.')) : null
  const taxaPeriodicidadeRaw = ((formData.get('taxaPeriodicidade') as string) || '').trim()
  const taxaPeriodicidade: 'mensal' | 'anual' | null =
    taxaPeriodicidadeRaw === 'anual'
      ? 'anual'
      : taxaPeriodicidadeRaw === 'mensal'
        ? 'mensal'
        : null
  const valorEntradaRaw = (formData.get('valorEntrada') as string) || ''
  const valorEntrada = valorEntradaRaw ? parseFloat(valorEntradaRaw) : null
  // Dados do vendedor
  const sellerName = ((formData.get('sellerName') as string) || '').trim().toUpperCase() || null
  const sellerCpf = ((formData.get('sellerCpf') as string) || '').trim() || null
  const sellerBirthDate = ((formData.get('sellerBirthDate') as string) || '').trim() || null
  const sellerCity = ((formData.get('sellerCity') as string) || '').trim() || null
  const sellerPhone = ((formData.get('sellerPhone') as string) || '').trim() || null
  const isVehicleInSellersNameRaw = formData.get('isVehicleInSellersName') as string | null
  const isVehicleInSellersName = isVehicleInSellersNameRaw === 'true' ? true : isVehicleInSellersNameRaw === 'false' ? false : null
  const registeredOwnerName = ((formData.get('registeredOwnerName') as string) || '').trim().toUpperCase() || null

  // Validações por campo.
  const fieldErrors: VeiculoFieldErrors = {}
  if (!marca) fieldErrors.marca = 'Informe a marca.'
  if (!modelo) fieldErrors.modelo = 'Informe o modelo.'

  if (!anoRaw) {
    fieldErrors.ano = 'Informe o ano.'
  } else if (Number.isNaN(ano) || ano < 1900 || ano > new Date().getFullYear() + 1) {
    fieldErrors.ano = `Ano deve estar entre 1900 e ${new Date().getFullYear() + 1}.`
  }

  if (precoRaw && (Number.isNaN(preco) || preco <= 0)) {
    fieldErrors.preco = 'Valor da venda inválido.'
  }

  if (precoComDescontoRaw) {
    if (precoComDescontoParsed === null || Number.isNaN(precoComDescontoParsed) || precoComDescontoParsed <= 0) {
      fieldErrors.precoComDesconto = 'Preço com desconto inválido.'
    } else if (preco == null || Number.isNaN(preco)) {
      fieldErrors.precoComDesconto = 'Informe o valor de venda para definir um desconto.'
    } else if (precoComDescontoParsed >= preco) {
      fieldErrors.precoComDesconto = 'O preço com desconto deve ser menor que o valor de venda.'
    }
  }

  if (quilometragem !== null && (Number.isNaN(quilometragem) || quilometragem < 0)) {
    fieldErrors.quilometragem = 'Quilometragem inválida.'
  }

  if (placa && !/^[A-Z]{3}-?\d{4}$|^[A-Z]{3}\d[A-Z]\d{2}$/.test(placa)) {
    fieldErrors.placa = 'Placa inválida. Use o formato ABC-1234 ou ABC1D23.'
  }

  if (renavam && !/^\d{9,11}$/.test(renavam.replace(/\D/g, ''))) {
    fieldErrors.renavam = 'Renavam inválido.'
  }

  if (cpfCliente && cpfCliente.replace(/\D/g, '').length < 11) {
    fieldErrors.cpfCliente = 'CPF incompleto.'
  }

  if (sellerPhone && sellerPhone.replace(/\D/g, '').length < 10) {
    fieldErrors.sellerPhone = 'Telefone incompleto.'
  }
  if (telefoneCliente && telefoneCliente.replace(/\D/g, '').length < 10) {
    fieldErrors.telefoneCliente = 'Telefone incompleto.'
  }

  if (telefonesAcessoria.some((t) => t.replace(/\D/g, '').length < 10)) {
    fieldErrors.telefoneAcessoria = 'Telefone da acessória incompleto.'
  }

  if (valorParcela !== null && (Number.isNaN(valorParcela) || valorParcela < 0)) {
    fieldErrors.valorParcela = 'Valor da parcela inválido.'
  }
  if (custoAcumulado !== null && (Number.isNaN(custoAcumulado) || custoAcumulado < 0)) {
    fieldErrors.custoAcumulado = 'Custo acumulado inválido.'
  }
  if (precoAquisicao !== null && (Number.isNaN(precoAquisicao) || precoAquisicao < 0)) {
    fieldErrors.precoAquisicao = 'Preço de aquisição inválido.'
  }
  if (dataAquisicao !== null && !ehDataValida(dataAquisicao)) {
    fieldErrors.dataAquisicao = 'Data de aquisição inválida.'
  }
  if (debitos !== null && (Number.isNaN(debitos) || debitos < 0)) {
    fieldErrors.debitos = 'Débitos inválido.'
  }
  if (parcelasRestantes !== null && (Number.isNaN(parcelasRestantes) || parcelasRestantes < 0)) {
    fieldErrors.parcelasRestantes = 'Parcelas inválidas.'
  }
  if (parcelasAtraso !== null && (Number.isNaN(parcelasAtraso) || parcelasAtraso < 0)) {
    fieldErrors.parcelasAtraso = 'Parcelas em atraso inválidas.'
  }

  if (taxaJuros !== null && (Number.isNaN(taxaJuros) || taxaJuros < 0 || taxaJuros > 50)) {
    fieldErrors.taxaJuros = 'Taxa de juros inválida (0 a 50%).'
  }
  if (valorEntrada !== null && (Number.isNaN(valorEntrada) || valorEntrada < 0)) {
    fieldErrors.valorEntrada = 'Entrada inválida.'
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { error: 'Verifique os campos destacados.', fieldErrors }
  }

  // Sem preço informado, armazena como null (fica no estoque sem valor exibido).
  const precoFinal: number | null = precoRaw ? preco : null

  try {
    const docRef = adminDb.collection('veiculos').doc()
    const now = new Date().toISOString()

    const novoVeiculo = {
      marca,
      modelo,
      ano,
      cor,
      quilometragem,
      preco: precoFinal,
      precoComDesconto: precoComDescontoRaw ? precoComDescontoParsed : null,
      tabelaFipe,
      cambio,
      combustivel,
      placa,
      renavam,
      descricao,
      fotos,
      localizacao,
      publico,
      vendidoEm,
      vendidoRegistradoEm,
      // Veículo cadastrado pelo dashboard é sempre da Liberty. O fluxo de
      // anúncios de terceiros grava `terceiro: true` por outra via.
      terceiro: false,
      terceiroInfo: null as Veiculo['terceiroInfo'],
      nomeCliente: nomeCliente || null,
      cpfCliente: cpfCliente ? encrypt(cpfCliente) : null,
      enderecoCliente: enderecoCliente || null,
      cidadeCliente: cidadeCliente || null,
      telefoneCliente: telefoneCliente || null,
      telefoneAcessoria: telefoneAcessoria || null,
      telefonesAcessoria,
      valorParcela,
      custoAcumulado,
      precoAquisicao,
      ...custosExtras,
      dataAquisicao,
      canalAquisicao,
      custoEfetivoTotal,
      debitos,
      debitosItens,
      parcelasRestantes,
      parcelasAtraso,
      parcelasAtrasoEm,
      banco,
      bancoCodigo,
      quitacaoPercent,
      descontoPercent,
      bancoCnpjs,
      taxaJuros,
      taxaPeriodicidade,
      valorEntrada,
      sellerName,
      sellerCpf: sellerCpf ? encrypt(sellerCpf) : null,
      sellerBirthDate,
      sellerCity,
      sellerPhone,
      isVehicleInSellersName,
      registeredOwnerName,
      created_by: user.uid,
      created_at: now,
      updated_at: now,
    }

    await docRef.set({
      ...novoVeiculo,
      portalPosVendaChave: chaveComprador(cpfCliente),
      portalQuitacaoChave: dataAquisicao ? chaveTitularQuitacao(sellerCpf) : null,
    })

    revalidatePath('/dashboard/veiculos')

    // Avisa quem tem interesse ativo nesse carro; falha aqui nunca derruba o cadastro.
    let interessados: InteressadoResumo[] = []
    if (hasPageAccess(user, 'interesses')) {
      try {
        interessados = await buscarInteressadosDoVeiculo({
          marca,
          modelo,
          ano,
          preco: novoVeiculo.precoComDesconto ?? novoVeiculo.preco ?? null,
          cambio: novoVeiculo.cambio,
          combustivel: novoVeiculo.combustivel,
          cor,
        })
      } catch (err) {
        console.error('Erro ao cruzar veículo com interesses:', err)
      }
    }

    return {
      success: 'Veículo cadastrado com sucesso!',
      veiculo: { id: docRef.id, ...novoVeiculo },
      interessados,
    }
  } catch (error: any) {
    return { error: `Erro ao cadastrar veículo: ${error.message}` }
  }
}

/**
 * Remove um veículo, suas fotos e contratos anexados. A lógica de exclusão
 * mora em `apagarVeiculoCompleto` (reaproveitada pelo cron `limpar-vendidos`);
 * aqui só ficam o gate de permissão e a revalidação de rotas.
 */
export async function deleteVehicle(id: string): Promise<{ success?: string; error?: string }> {
  try {
    await assertPodeGerenciarVeiculos()
  } catch (err: any) {
    return { error: err.message }
  }

  try {
    await apagarVeiculoCompleto(id)
    revalidatePath('/dashboard/veiculos')
    revalidatePath('/estoque')
    return { success: 'Veículo removido com sucesso!' }
  } catch (error: any) {
    return { error: `Erro ao deletar veículo: ${error.message}` }
  }
}

/**
 * Atualiza um veículo existente no banco de dados.
 */
export async function updateVehicle(id: string, formData: FormData): Promise<VeiculoResponse> {
  try {
    await assertPodeGerenciarVeiculos()
  } catch (err: any) {
    return { error: err.message }
  }

  // Extrair campos
  const marca = ((formData.get('marca') as string) || '').trim().toUpperCase()
  const modelo = ((formData.get('modelo') as string) || '').trim().toUpperCase()
  const anoRaw = (formData.get('ano') as string) || ''
  const ano = parseInt(anoRaw, 10)
  const cor = ((formData.get('cor') as string) || '').trim() || null
  const quilometragemRaw = (formData.get('quilometragem') as string) || ''
  const quilometragem = quilometragemRaw ? parseInt(quilometragemRaw, 10) : null
  const precoRaw = (formData.get('preco') as string) || ''
  const preco = parseFloat(precoRaw)
  const precoComDescontoRaw = (formData.get('precoComDesconto') as string) || ''
  const precoComDescontoParsed = precoComDescontoRaw ? parseFloat(precoComDescontoRaw) : null
  const tabelaFipeRaw = (formData.get('tabelaFipe') as string) || ''
  const tabelaFipe = tabelaFipeRaw ? parseFloat(tabelaFipeRaw) : null
  const cambio = (formData.get('cambio') as string) || 'manual'
  const combustivel = (formData.get('combustivel') as string) || 'flex'
  const placa = ((formData.get('placa') as string) || '').trim().toUpperCase() || null
  const renavam = ((formData.get('renavam') as string) || '').trim() || null
  const descricao = ((formData.get('descricao') as string) || '').trim() || null
  const fotosJson = formData.get('fotos') as string
  const fotosFinal: string[] = fotosJson ? JSON.parse(fotosJson) : []
  const localizacaoRaw = ((formData.get('localizacao') as string) || '').trim()
  const localizacao = localizacaoRaw === 'bauru' ? 'Bauru/SP' : localizacaoRaw === 'jau' ? 'Jaú/SP' : (localizacaoRaw || 'Jaú/SP')
  // Todo veículo fica no mesmo estoque; o toggle Público/Privado só controla
  // se ele aparece no site (padrão: público).
  const publicoRaw = formData.get('publico') as string | null
  const publico = publicoRaw !== 'false'

  // Campos opcionais de cliente / financiamento
  const nomeCliente = ((formData.get('nomeCliente') as string) || '').trim().toUpperCase()
  const cpfCliente = ((formData.get('cpfCliente') as string) || '').trim()
  const enderecoCliente = ((formData.get('enderecoCliente') as string) || '').trim()
  const cidadeCliente = ((formData.get('cidadeCliente') as string) || '').trim()
  const telefoneCliente = ((formData.get('telefoneCliente') as string) || '').trim()
  const telefonesAcessoria = formData
    .getAll('telefonesAcessoria')
    .map((t) => String(t).trim())
    .filter(Boolean)
  const telefoneLegado = ((formData.get('telefoneAcessoria') as string) || '').trim()
  if (telefonesAcessoria.length === 0 && telefoneLegado) telefonesAcessoria.push(telefoneLegado)
  // Primeiro telefone continua em telefoneAcessoria (compatibilidade com leitores antigos).
  const telefoneAcessoria = telefonesAcessoria[0] ?? ''
  const valorParcelaRaw = (formData.get('valorParcela') as string) || ''
  const valorParcela = valorParcelaRaw ? parseFloat(valorParcelaRaw) : null
  const custoAcumuladoRaw = (formData.get('custoAcumulado') as string) || ''
  const custoAcumulado = custoAcumuladoRaw ? parseFloat(custoAcumuladoRaw) : null
  const precoAquisicaoRaw = (formData.get('precoAquisicao') as string) || ''
  const precoAquisicao = precoAquisicaoRaw ? parseFloat(precoAquisicaoRaw) : null
  const { custos: custosExtras, total: custosExtrasTotal } = lerCustosExtras(formData)
  const dataAquisicao = ((formData.get('dataAquisicao') as string) || '').trim() || null
  const canalRaw = ((formData.get('canalAquisicao') as string) || '').trim()
  const canalAquisicao = CANAIS_AQUISICAO.some((c) => c.value === canalRaw) ? canalRaw : null
  const debitosItens = parseDebitosItens(formData.get('debitosItens'))
  const debitosCalculado = debitosItens.reduce((acc, i) => acc + i.valor, 0)
  const debitosRaw = (formData.get('debitos') as string) || ''
  const debitosManual = debitosRaw ? parseFloat(debitosRaw) : null
  const debitos =
    debitosItens.length > 0
      ? debitosCalculado
      : debitosManual !== null
        ? debitosManual
        : null
  // Custo efetivo total: soma interna de débitos + preço de aquisição. Sempre
  // derivado — o cliente só exibe, o servidor é a fonte da verdade.
  const custoEfetivoTotal = (debitos ?? 0) + (precoAquisicao ?? 0) + custosExtrasTotal || null
  const parcelasRestantesRaw = (formData.get('parcelasRestantes') as string) || ''
  const parcelasRestantes = parcelasRestantesRaw ? parseInt(parcelasRestantesRaw, 10) : null
  const parcelasAtrasoRaw = (formData.get('parcelasAtraso') as string) || ''
  const parcelasAtraso = parcelasAtrasoRaw ? parseInt(parcelasAtrasoRaw, 10) : null
  const parcelasAtrasoEmRaw = ((formData.get('parcelasAtrasoEm') as string) || '').trim()
  // A data é a do preenchimento; se o cliente não mandar (ou mandar lixo), vale hoje.
  const parcelasAtrasoEm =
    parcelasAtraso === null
      ? null
      : /^\d{4}-\d{2}-\d{2}$/.test(parcelasAtrasoEmRaw)
        ? parcelasAtrasoEmRaw
        : new Date().toISOString().slice(0, 10)
  // Financiamento — projeção de quitação
  const bancoRaw = ((formData.get('banco') as string) || '').trim()
  const bancoCodigoRaw = ((formData.get('bancoCodigo') as string) || '').trim().toLowerCase()
  const bancoCodigo = bancoCodigoRaw || null
  const banco = bancoRaw || null
  const quitacaoPercentRaw = ((formData.get('quitacaoPercent') as string) || '').trim().replace(',', '.')
  const quitacaoPercent = quitacaoPercentRaw ? parseFloat(quitacaoPercentRaw) : null
  const descontoPercentRaw = ((formData.get('descontoPercent') as string) || '').trim().replace(',', '.')
  const descontoPercent = descontoPercentRaw ? parseFloat(descontoPercentRaw) : null
  const bancoCnpjsRaw = ((formData.get('bancoCnpjs') as string) || '').trim()
  const bancoCnpjs = bancoCnpjsRaw
    ? bancoCnpjsRaw
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : []
  const taxaJurosRaw = (formData.get('taxaJuros') as string) || ''
  const taxaJuros = taxaJurosRaw ? parseFloat(taxaJurosRaw.replace(',', '.')) : null
  const taxaPeriodicidadeRaw = ((formData.get('taxaPeriodicidade') as string) || '').trim()
  const taxaPeriodicidade: 'mensal' | 'anual' | null =
    taxaPeriodicidadeRaw === 'anual'
      ? 'anual'
      : taxaPeriodicidadeRaw === 'mensal'
        ? 'mensal'
        : null
  const valorEntradaRaw = (formData.get('valorEntrada') as string) || ''
  const valorEntrada = valorEntradaRaw ? parseFloat(valorEntradaRaw) : null
  // Dados do vendedor
  const sellerName = ((formData.get('sellerName') as string) || '').trim().toUpperCase() || null
  const sellerCpf = ((formData.get('sellerCpf') as string) || '').trim() || null
  const sellerBirthDate = ((formData.get('sellerBirthDate') as string) || '').trim() || null
  const sellerCity = ((formData.get('sellerCity') as string) || '').trim() || null
  const sellerPhone = ((formData.get('sellerPhone') as string) || '').trim() || null
  const isVehicleInSellersNameRaw = formData.get('isVehicleInSellersName') as string | null
  const isVehicleInSellersName = isVehicleInSellersNameRaw === 'true' ? true : isVehicleInSellersNameRaw === 'false' ? false : null
  const registeredOwnerName = ((formData.get('registeredOwnerName') as string) || '').trim().toUpperCase() || null

  // Validações
  const fieldErrors: VeiculoFieldErrors = {}
  if (!marca) fieldErrors.marca = 'Informe a marca.'
  if (!modelo) fieldErrors.modelo = 'Informe o modelo.'

  if (!anoRaw) {
    fieldErrors.ano = 'Informe o ano.'
  } else if (Number.isNaN(ano) || ano < 1900 || ano > new Date().getFullYear() + 1) {
    fieldErrors.ano = `Ano deve estar entre 1900 e ${new Date().getFullYear() + 1}.`
  }

  if (precoRaw && (Number.isNaN(preco) || preco <= 0)) {
    fieldErrors.preco = 'Valor da venda inválido.'
  }

  if (precoComDescontoRaw) {
    if (precoComDescontoParsed === null || Number.isNaN(precoComDescontoParsed) || precoComDescontoParsed <= 0) {
      fieldErrors.precoComDesconto = 'Preço com desconto inválido.'
    } else if (preco == null || Number.isNaN(preco)) {
      fieldErrors.precoComDesconto = 'Informe o valor de venda para definir um desconto.'
    } else if (precoComDescontoParsed >= preco) {
      fieldErrors.precoComDesconto = 'O preço com desconto deve ser menor que o valor de venda.'
    }
  }

  if (quilometragem !== null && (Number.isNaN(quilometragem) || quilometragem < 0)) {
    fieldErrors.quilometragem = 'Quilometragem inválida.'
  }

  if (placa && !/^[A-Z]{3}-?\d{4}$|^[A-Z]{3}\d[A-Z]\d{2}$/.test(placa)) {
    fieldErrors.placa = 'Placa inválida.'
  }

  if (renavam && !/^\d{9,11}$/.test(renavam.replace(/\D/g, ''))) {
    fieldErrors.renavam = 'Renavam inválido.'
  }

  if (cpfCliente && cpfCliente.replace(/\D/g, '').length < 11) {
    fieldErrors.cpfCliente = 'CPF incompleto.'
  }

  if (sellerPhone && sellerPhone.replace(/\D/g, '').length < 10) {
    fieldErrors.sellerPhone = 'Telefone incompleto.'
  }
  if (telefoneCliente && telefoneCliente.replace(/\D/g, '').length < 10) {
    fieldErrors.telefoneCliente = 'Telefone incompleto.'
  }

  if (telefonesAcessoria.some((t) => t.replace(/\D/g, '').length < 10)) {
    fieldErrors.telefoneAcessoria = 'Telefone da acessória incompleto.'
  }

  if (valorParcela !== null && (Number.isNaN(valorParcela) || valorParcela < 0)) {
    fieldErrors.valorParcela = 'Valor da parcela inválido.'
  }
  if (custoAcumulado !== null && (Number.isNaN(custoAcumulado) || custoAcumulado < 0)) {
    fieldErrors.custoAcumulado = 'Custo acumulado inválido.'
  }
  if (precoAquisicao !== null && (Number.isNaN(precoAquisicao) || precoAquisicao < 0)) {
    fieldErrors.precoAquisicao = 'Preço de aquisição inválido.'
  }
  if (dataAquisicao !== null && !ehDataValida(dataAquisicao)) {
    fieldErrors.dataAquisicao = 'Data de aquisição inválida.'
  }
  if (debitos !== null && (Number.isNaN(debitos) || debitos < 0)) {
    fieldErrors.debitos = 'Débitos inválido.'
  }
  if (parcelasRestantes !== null && (Number.isNaN(parcelasRestantes) || parcelasRestantes < 0)) {
    fieldErrors.parcelasRestantes = 'Parcelas inválidas.'
  }
  if (parcelasAtraso !== null && (Number.isNaN(parcelasAtraso) || parcelasAtraso < 0)) {
    fieldErrors.parcelasAtraso = 'Parcelas em atraso inválidas.'
  }

  if (taxaJuros !== null && (Number.isNaN(taxaJuros) || taxaJuros < 0 || taxaJuros > 50)) {
    fieldErrors.taxaJuros = 'Taxa de juros inválida (0 a 50%).'
  }
  if (valorEntrada !== null && (Number.isNaN(valorEntrada) || valorEntrada < 0)) {
    fieldErrors.valorEntrada = 'Entrada inválida.'
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { error: 'Verifique os campos destacados.', fieldErrors }
  }

  // Sem preço informado, armazena como null (fica no estoque sem valor exibido).
  const precoFinal: number | null = precoRaw ? preco : null

  try {
    const docRef = adminDb.collection('veiculos').doc(id)
    const doc = await docRef.get()

    if (!doc.exists) {
      return { error: 'Veículo não encontrado.' }
    }

    const veiculoAntigo = doc.data()
    const bucket = adminStorage.bucket()

    // Apagar fotos removidas do Storage
    if (veiculoAntigo?.fotos?.length) {
      for (const url of veiculoAntigo.fotos) {
        if (fotosFinal.includes(url)) continue
        const filePath = extractFirebaseStoragePath(url)
        if (!filePath) {
          console.warn(`Foto com URL de provedor não suportado para exclusão automática: ${url}`)
          continue
        }
        try {
          await bucket.file(filePath).delete()
        } catch (err) {
          console.error(`Erro ao deletar arquivo removido ${filePath}:`, err)
        }
      }
    }

    const now = new Date().toISOString()
    const atualizacao = {
      marca,
      modelo,
      ano,
      cor,
      quilometragem,
      preco: precoFinal,
      precoComDesconto: precoComDescontoRaw ? precoComDescontoParsed : null,
      tabelaFipe,
      cambio,
      combustivel,
      placa,
      renavam,
      descricao,
      fotos: fotosFinal,
      localizacao,
      publico,
      nomeCliente: nomeCliente || null,
      cpfCliente: cpfCliente ? encrypt(cpfCliente) : null,
      enderecoCliente: enderecoCliente || null,
      cidadeCliente: cidadeCliente || null,
      telefoneCliente: telefoneCliente || null,
      telefoneAcessoria: telefoneAcessoria || null,
      telefonesAcessoria,
      valorParcela,
      custoAcumulado,
      precoAquisicao,
      ...custosExtras,
      dataAquisicao,
      canalAquisicao,
      custoEfetivoTotal,
      debitos,
      debitosItens,
      parcelasRestantes,
      parcelasAtraso,
      parcelasAtrasoEm,
      banco,
      bancoCodigo,
      quitacaoPercent,
      descontoPercent,
      bancoCnpjs,
      taxaJuros,
      taxaPeriodicidade,
      valorEntrada,
      sellerName,
      sellerCpf: sellerCpf ? encrypt(sellerCpf) : null,
      sellerBirthDate,
      sellerCity,
      sellerPhone,
      isVehicleInSellersName,
      registeredOwnerName,
      updated_at: now,
    }

    await docRef.update({
      ...atualizacao,
      portalPosVendaChave: veiculoAntigo?.terceiro !== true ? chaveComprador(cpfCliente) : null,
      portalQuitacaoChave: dataAquisicao && veiculoAntigo?.terceiro !== true ? chaveTitularQuitacao(sellerCpf) : null,
    })

    // `atualizacao.custoEfetivoTotal` cobre só débitos + preço de aquisição;
    // dobra as manutenções não canceladas por cima do valor já gravado.
    await recalcularCustoEfetivoTotal(id)

    revalidatePath('/dashboard/veiculos')
    return {
      success: 'Veículo atualizado com sucesso!',
      veiculo: { id, ...veiculoAntigo, ...atualizacao } as Veiculo
    }
  } catch (error: any) {
    return { error: `Erro ao atualizar veículo: ${error.message}` }
  }
}

/**
 * Receita no Financeiro gerada pela venda do veículo. ID determinístico:
 * registrar de novo sobrescreve (sem duplicar) e desfazer a venda a remove.
 */
function lancamentoDaVenda(veiculoId: string) {
  return adminDb.collection('transacoes').doc(`venda_${veiculoId}`)
}

/** Destino da venda no Financeiro: tudo de uma vez, uma parte em vários meses, ou nada (lançado à mão depois). */
export type VendaFinanceiro =
  | { modo: 'tudo' }
  | { modo: 'parcelado'; valor: number; meses: number }
  | { modo: 'nenhum' }

/** Todos os lançamentos gerados pela venda (o único `venda_<id>` ou as parcelas `venda_<id>_<n>`). */
async function lancamentosDaVenda(veiculoId: string) {
  const snap = await adminDb.collection('transacoes').where('origemVeiculoId', '==', veiculoId).get()
  return snap.docs.filter((d) => d.id === `venda_${veiculoId}` || d.id.startsWith(`venda_${veiculoId}_`))
}

function somarMeses(dataIso: string, n: number): string {
  const [a, m, d] = dataIso.split('-').map(Number)
  const total = (m - 1) + n
  const ano = a + Math.floor(total / 12)
  const mes = (total % 12) + 1
  const ultimo = new Date(ano, mes, 0).getDate()
  return `${ano}-${String(mes).padStart(2, '0')}-${String(Math.min(d, ultimo)).padStart(2, '0')}`
}

/**
 * Marca o veículo como vendido pelo `precoVenda` informado: grava preço e lucro
 * (venda − custo efetivo total, em % do custo) e lança o preço de venda como
 * receita "Venda de Veículo" no Financeiro.
 */
export async function registrarVendaVeiculo(
  id: string,
  precoVenda: number,
  dataVenda?: string,
  financeiro: VendaFinanceiro = { modo: 'tudo' },
): Promise<VeiculoResponse> {
  let user: { uid: string }
  try {
    user = (await assertPodeGerenciarVeiculos()) as { uid: string }
  } catch (err: any) {
    return { error: err.message }
  }

  if (!Number.isFinite(precoVenda) || precoVenda <= 0) {
    return { error: 'Informe o preço de venda.' }
  }
  const dataInformada = dataVendaParaIso(dataVenda)
  if (dataInformada.error) return { error: dataInformada.error }

  if (financeiro.modo === 'parcelado') {
    const { valor, meses } = financeiro
    if (!Number.isFinite(valor) || valor <= 0) return { error: 'Informe o valor a lançar no Financeiro.' }
    if (valor > precoVenda) return { error: 'O valor a lançar não pode ser maior que o preço de venda.' }
    if (!Number.isInteger(meses) || meses < 2 || meses > 60) return { error: 'Informe de 2 a 60 meses.' }
  }

  try {
    // Garante que o custo usado no lucro está atualizado (manutenções etc.).
    await recalcularCustoEfetivoTotal(id)

    const docRef = adminDb.collection('veiculos').doc(id)
    const doc = await docRef.get()
    if (!doc.exists) return { error: 'Veículo não encontrado.' }
    const dados = doc.data() || {}

    const custo = Number(dados.custoEfetivoTotal) || 0
    const lucroVendaPercent =
      custo > 0 ? Math.round(((precoVenda - custo) / custo) * 10000) / 100 : null

    const now = new Date().toISOString()
    const nomeVeiculo = [dados.marca, dados.modelo, dados.ano].filter(Boolean).join(' ')
    const batch = adminDb.batch()
    batch.update(docRef, {
      vendidoEm: dataInformada.iso ?? now,
      vendidoRegistradoEm: dados.vendidoEm ? dados.vendidoRegistradoEm || dados.vendidoEm : now,
      portalPosVendaChave: dados.terceiro !== true ? chaveComprador(documentoQuitacao(dados.cpfCliente)) : null,
      vendidoOculto: false,
      precoVendaFinal: precoVenda,
      lucroVendaPercent,
      updated_at: now,
    })
    // Registrar de novo troca os lançamentos anteriores da venda.
    for (const antigo of await lancamentosDaVenda(id)) batch.delete(antigo.ref)

    const descBase = `Venda: ${nomeVeiculo || 'Veículo'}${dados.placa ? ` (${dados.placa})` : ''}`
    const dataBase = dataInformada.iso ? dataInformada.iso.slice(0, 10) : hojeSaoPaulo()
    const base = {
      categoria: 'Venda de Veículo',
      tipo: 'receita',
      origemVeiculoId: id,
      created_by: user?.uid ?? null,
      created_at: now,
      updated_at: now,
    }
    if (financeiro.modo === 'tudo') {
      batch.set(lancamentoDaVenda(id), {
        ...base, descricao: descBase, valor: precoVenda, data: dataBase, status: 'concluido',
      })
    } else if (financeiro.modo === 'parcelado') {
      const { valor, meses } = financeiro
      const centavos = Math.round(valor * 100)
      const parcela = Math.floor(centavos / meses)
      const hoje = hojeSaoPaulo()
      for (let i = 0; i < meses; i++) {
        const cents = i === meses - 1 ? centavos - parcela * (meses - 1) : parcela
        const data = somarMeses(dataBase, i)
        batch.set(adminDb.collection('transacoes').doc(`venda_${id}_${i + 1}`), {
          ...base,
          descricao: `${descBase} — parcela ${i + 1}/${meses}`,
          valor: cents / 100,
          data,
          status: data <= hoje ? 'concluido' : 'pendente',
        })
      }
    }
    await batch.commit()

    revalidatePath('/dashboard/veiculos')
    revalidatePath('/dashboard/financeiro')
    revalidatePath('/estoque')
    return {
      success:
        financeiro.modo === 'nenhum'
          ? 'Veículo vendido. Nada foi lançado no Financeiro — adicione o valor manualmente.'
          : 'Veículo vendido e lançado no Financeiro!',
    }
  } catch (error: any) {
    return { error: `Erro ao registrar a venda: ${error.message}` }
  }
}

/**
 * Define o estado do veículo no estoque (Disponível / Vendido / Privado)
 * isoladamente, sem passar pelas validações dos demais campos do cadastro
 * (placa, renavam, CPF, telefones, preços etc.). Existe porque o seletor, ao
 * ser salvo junto do formulário inteiro em `updateVehicle`, ficava bloqueado
 * sempre que algum outro campo do veículo tinha dado legado que não passa
 * mais nas validações atuais — mesmo sem relação nenhuma com o estado.
 *
 * - `disponivel` → `{ publico: true,  vendidoEm: null }`
 * - `privado`    → `{ publico: false, vendidoEm: null }`
 * - `vendido`    → `{ vendidoEm: <agora> }` (não mexe em `publico`: `vendidoEm`
 *   já domina no site e na página pública do veículo)
 */
export async function setVeiculoEstoqueEstado(
  id: string,
  estado: 'disponivel' | 'vendido' | 'privado',
): Promise<VeiculoResponse> {
  try {
    await assertPodeGerenciarVeiculos()
  } catch (err: any) {
    return { error: err.message }
  }

  try {
    const docRef = adminDb.collection('veiculos').doc(id)
    const doc = await docRef.get()

    if (!doc.exists) {
      return { error: 'Veículo não encontrado.' }
    }

    const now = new Date().toISOString()
    const patch: Record<string, unknown> = { updated_at: now, vendidoOculto: false }
    let success: string
    if (estado === 'vendido') {
      patch.vendidoEm = now
      patch.vendidoRegistradoEm = doc.get('vendidoEm') ? doc.get('vendidoRegistradoEm') || doc.get('vendidoEm') : now
      patch.portalPosVendaChave = doc.get('terceiro') !== true ? chaveComprador(documentoQuitacao(doc.get('cpfCliente'))) : null
      success = 'Veículo marcado como vendido.'
    } else if (estado === 'privado') {
      patch.publico = false
      patch.vendidoEm = null
      patch.vendidoRegistradoEm = null
      success = 'Veículo agora está privado.'
    } else {
      patch.publico = true
      patch.vendidoEm = null
      patch.vendidoRegistradoEm = null
      success = 'Veículo de volta ao estoque.'
    }

    if (estado === 'vendido') {
      await docRef.update(patch)
    } else {
      // Saiu de "vendido": desfaz a venda — zera preço/lucro e remove a receita
      // que havia sido lançada no Financeiro.
      patch.precoVendaFinal = null
      patch.lucroVendaPercent = null
      const batch = adminDb.batch()
      batch.update(docRef, patch)
      for (const l of await lancamentosDaVenda(id)) batch.delete(l.ref)
      await batch.commit()
      revalidatePath('/dashboard/financeiro')
    }

    revalidatePath('/dashboard/veiculos')
    revalidatePath('/estoque')
    return { success }
  } catch (error: any) {
    return { error: `Erro ao atualizar o estado do veículo: ${error.message}` }
  }
}



/**
 * Corrige a data da venda de um veículo já vendido (a venda pode ter sido
 * registrada num dia diferente do dia em que aconteceu). Acerta também a data
 * da receita lançada no Financeiro, se existir.
 */
export async function atualizarDataVenda(
  id: string,
  dataVenda: string,
): Promise<VeiculoResponse> {
  try {
    await assertPodeGerenciarVeiculos()
  } catch (err: any) {
    return { error: err.message }
  }

  const data = dataVendaParaIso(dataVenda)
  if (data.error) return { error: data.error }
  if (!data.iso) return { error: 'Informe a data da venda.' }

  try {
    const docRef = adminDb.collection('veiculos').doc(id)
    const doc = await docRef.get()
    if (!doc.exists) return { error: 'Veículo não encontrado.' }
    if (!doc.data()?.vendidoEm) return { error: 'O veículo não está marcado como vendido.' }

    const now = new Date().toISOString()
    const batch = adminDb.batch()
    batch.update(docRef, { vendidoEm: data.iso, updated_at: now })
    const lancRef = lancamentoDaVenda(id)
    if ((await lancRef.get()).exists) {
      batch.update(lancRef, { data: data.iso.slice(0, 10), updated_at: now })
    }
    await batch.commit()

    revalidatePath('/dashboard/veiculos')
    revalidatePath('/dashboard/financeiro')
    revalidatePath('/estoque')
    return { success: 'Data da venda atualizada.' }
  } catch (error: any) {
    return { error: `Erro ao atualizar a data da venda: ${error.message}` }
  }
}
