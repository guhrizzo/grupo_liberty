'use client'

import { useState, useRef, useCallback, useEffect, useLayoutEffect, useTransition, useMemo } from 'react'
import { temAcessoPagina } from '@/constants/permissoes'
import Image from 'next/image'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { comprimirFoto, FOTO_TAMANHO_MAX_ENVIO } from '@/utils/veiculos/comprimir-foto'
import { IconPlus, IconUpload, IconX, IconCar, IconCash, IconSearch, IconLoader2, IconArrowsMaximize, IconFileText, IconTrash, IconAlertTriangle, IconArrowLeft, IconArrowRight, IconStar } from '@tabler/icons-react'
import LoadingBar from '../../components/LoadingBar'
import PhotoLightbox from '../../components/PhotoLightbox'
import SeletorVisualizacao from '../../components/SeletorVisualizacao'
import { useModoVisualizacao } from '../../components/useModoVisualizacao'
import {
  Breadcrumb,
  Button,
  ConfirmDialog,
  EmptyState,
  FiltrosAtivos,
  Input,
  Modal,
  Select,
  Textarea,
  useToast,
} from '../../components/ui'
import { formatCurrency, formatKm, formatDate, formatDateTime } from '@/utils/format'
import VeiculoDetalhesModal from './VeiculoDetalhesModal'
import DocumentosComprador from './DocumentosComprador'
import { casaBusca } from '@/utils/busca'
import { SEGURO_STATUS, type ResumoSeguro } from '../seguro/types'
import type { ResumoVeiculo } from './resumo-types'
import type { UltimaQuitacao } from '../quitacoes/types'
import type { InteressadoResumo } from '../interesses/types'
import { maskCPFCNPJ, maskPhone, maskPlate, maskRenavam, maskMoney, parseMoney, onlyDigits, moneyFromNumber } from '@/utils/masks'
import { CANAIS_AQUISICAO, CAMBIO_OPCOES, COMBUSTIVEL_OPCOES } from '@/utils/veiculos/opcoes'
import { BANCOS, getBancoByCodigo, bancoOptionLabel } from '@/constants/bancos'
import {
  DEBITOS,
  getDebitoDefinicao,
  type DebitoItemDefinicao,
} from '@/constants/debitos'
import { quitacaoEstimada } from '@/utils/financing'
import { parcelasAtrasoAtual } from '@/utils/veiculos/parcelas-atraso'
import { diasEmEstoque, diasEntre } from '@/utils/veiculos/tempo-estoque'
import { CUSTOS_EXTRAS } from '@/constants/custos'
import {
  createVehicle,
  updateVehicle,
  deleteVehicle,
  uploadVehiclePhotos,
  setVeiculoEstoqueEstado,
  registrarVendaVeiculo,
  atualizarDataVenda,
  type Veiculo,
  type LocalizacaoVeiculo,
  type VeiculoFieldErrors,
} from './actions'
import { estoqueEstadoDe, type EstoqueEstado } from './public'
import {
  listarContratosVeiculoAction,
  removerContratoVeiculoAction,
  type VeiculoContrato,
} from '@/app/veiculos/[id]/actions'
import { anexarContratoVeiculo } from '@/app/veiculos/[id]/anexarContrato'
import { listarCategoriasContrato } from '@/app/dashboard/contratos/categorias.actions'
import { listarManutencoesVeiculo } from '@/app/dashboard/manutencao/actions'
import type { ContratoCategoria } from '@/app/dashboard/contratos/types'

// ─── Types ───────────────────────────────────────────────────────────────────

interface VeiculosClientProps {
  currentUser: any
  veiculos: Veiculo[]
  /** Última quitação negociada de cada veículo (histórico completo em /dashboard/quitacoes). */
  ultimasQuitacoes?: Record<string, UltimaQuitacao>
  /** Resumo de propostas e manutenções de cada veículo. */
  resumos?: Record<string, ResumoVeiculo>
  /** Situação do seguro (cancelamento/reembolso) de cada veículo. */
  seguros?: Record<string, ResumoSeguro>
}

/** Última quitação negociada, com atalho para o histórico do veículo. */
function UltimaQuitacaoLinha({ veiculoId, quitacao }: { veiculoId: string; quitacao: UltimaQuitacao | undefined }) {
  if (!quitacao) return null
  return (
    <p className="text-xs text-neutral-500">
      Quitação: <span className="font-bold text-liberty-deep">{formatCurrency(quitacao.valor)}</span> em{' '}
      {formatDate(quitacao.data)} ·{' '}
      <Link href={`/dashboard/quitacoes?veiculo=${veiculoId}`} className="font-semibold underline hover:text-neutral-900">
        Histórico
      </Link>
    </p>
  )
}

const STATUS_PROPOSTA = { pendente: 'Pendente', aceito: 'Aceita', recusado: 'Recusada' } as const

/** Última proposta (negociação) e total de manutenção, com atalho para cada aba. */
function ResumoAbasLinha({ resumo, seguro }: { resumo: ResumoVeiculo | undefined; seguro: ResumoSeguro | undefined }) {
  if (!resumo?.proposta && !resumo?.manutencao && !seguro) return null
  const proposta = resumo?.proposta
  const manutencao = resumo?.manutencao
  return (
    <p className="text-xs text-neutral-500">
      {proposta && (
        <>
          Negociação: <span className="font-semibold text-neutral-700">{STATUS_PROPOSTA[proposta.status]}</span>
          {proposta.data && ` em ${formatDate(proposta.data.slice(0, 10))}`}
          {proposta.telefone && ` · ${proposta.telefone}`}{' '}
          <Link href="/dashboard/propostas" className="font-semibold underline hover:text-neutral-900">
            Propostas
          </Link>
        </>
      )}
      {proposta && manutencao && ' · '}
      {manutencao && (
        <>
          Manutenção:{' '}
          <span className="font-semibold text-neutral-700">
            {manutencao.total > 0 ? formatCurrency(manutencao.total) : `${manutencao.quantidade} em aberto`}
          </span>{' '}
          <Link href="/dashboard/manutencao" className="font-semibold underline hover:text-neutral-900">
            Detalhes
          </Link>
        </>
      )}
      {seguro && (
        <>
          {(proposta || manutencao) && ' · '}
          Seguro: <span className="font-semibold text-neutral-700">{SEGURO_STATUS.find((o) => o.value === seguro.status)?.label}</span>
          {seguro.status === 'cancelado'
            ? ` (${formatCurrency(seguro.valorCancelado)})`
            : seguro.status === 'pendente' && seguro.valorPrevisto > 0
              ? ` (previsto ${formatCurrency(seguro.valorPrevisto)})`
              : ''}{' '}
          <Link href="/dashboard/seguro" className="font-semibold underline hover:text-neutral-900">
            Seguro
          </Link>
        </>
      )}
    </p>
  )
}

/** Banco do financiamento e telefone(s) da acessória, nos cards. */
function BancoAcessoriaLinha({ banco, telefones }: { banco: string | null | undefined; telefones: string[] | undefined }) {
  const tels = (telefones ?? []).filter(Boolean).map(maskPhone)
  if (!banco && tels.length === 0) return null
  return (
    <p className="text-xs text-neutral-500">
      {banco && (
        <>
          Banco: <span className="font-semibold text-neutral-700">{banco}</span>
        </>
      )}
      {banco && tels.length > 0 && ' · '}
      {tels.length > 0 && (
        <>
          Acessória: <span className="font-semibold text-neutral-700">{tels.join(', ')}</span>
        </>
      )}
    </p>
  )
}

/** Quitação estimada: dívida restante (parcela × restantes) menos o desconto do banco. */
function QuitacaoEstimadaLinha({
  valorParcela,
  parcelasRestantes,
  descontoPercent,
}: {
  valorParcela: number | null | undefined
  parcelasRestantes: number | null | undefined
  descontoPercent: number | null | undefined
}) {
  const valor = quitacaoEstimada({ valorParcela, parcelasRestantes, descontoPercent })
  return (
    <p className="text-xs text-neutral-500">
      Quitação estimada:{' '}
      {valor != null ? (
        <span className="font-bold text-liberty-deep">{formatCurrency(valor)}</span>
      ) : (
        <span>informe banco (% desconto), valor da parcela e parcelas restantes</span>
      )}
    </p>
  )
}

/** Parcelas em atraso hoje: o valor informado no cadastro + 1 por mês que passou. */
function ParcelasAtrasoLinha({ v }: { v: Veiculo }) {
  const atual = parcelasAtrasoAtual({
    base: v.parcelasAtraso,
    informadoEm: v.parcelasAtrasoEm,
    parcelasRestantes: v.parcelasRestantes,
  })
  if (atual == null) return null
  return (
    <p className="text-xs text-neutral-500">
      Parcelas em atraso:{' '}
      <span className={atual > 0 ? 'font-bold text-red-600' : 'font-bold text-liberty-deep'}>{atual}</span>
      {v.parcelasAtrasoEm && v.parcelasAtraso !== atual ? (
        <span> (eram {v.parcelasAtraso} em {formatDate(v.parcelasAtrasoEm)})</span>
      ) : null}
    </p>
  )
}

/** OTM do veículo: dias em estoque (entrada → hoje) ou, se vendido, entrada → venda. */
const FUSO_SP = 'America/Sao_Paulo'

/** YYYY-MM-DD (fuso de SP) para o `<input type="date">`; `agora` se não houver data. */
function dataParaInput(iso?: string | null): string {
  const d = iso ? new Date(iso) : new Date()
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-CA', { timeZone: FUSO_SP })
}

function TempoEstoqueLinha({ v }: { v: Veiculo }) {
  if (v.terceiro) return null
  const dias = diasEmEstoque(v)
  if (dias === null) return null
  const texto = `${dias} ${dias === 1 ? 'dia' : 'dias'}`
  const compra = v.dataAquisicao ? (
    <p className="text-xs text-neutral-500">
      Comprado em <span className="font-bold text-liberty-deep">{formatDate(v.dataAquisicao)}</span>
    </p>
  ) : null
  if (v.vendidoEm) {
    const diasVendido = diasEntre(v.vendidoEm)
    return (
      <>
        {compra}
        <p className="text-xs text-neutral-500">
          Vendido em <span className="font-bold text-liberty-deep">{formatDate(v.vendidoEm)}</span>
          {' '}· {texto} em estoque
        </p>
        {diasVendido !== null && (
          <p className="text-xs text-neutral-500">
            Vendido há{' '}
            <span className="font-bold text-liberty-deep">
              {diasVendido === 0 ? 'menos de 1 dia' : `${diasVendido} ${diasVendido === 1 ? 'dia' : 'dias'}`}
            </span>
          </p>
        )}
      </>
    )
  }
  return (
    <>
      {compra}
      <p className="text-xs text-neutral-500">
        Em estoque há <span className="font-bold text-liberty-deep">{texto}</span>
      </p>
    </>
  )
}

interface PhotoPreview {
  file?: File
  url: string
  isExisting?: boolean
}

// Mesmo padrão usado em /dashboard/consulta-fipe e /dashboard/propostas/nova
// (Mercosul ou tradicional).
const PLACA_REGEX = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/
const placaSemMascara = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '')

// O Sistema Puxa Placa devolve o combustível em texto livre (ex.: "Flex",
// "Gasolina/Álcool") — normaliza pro value que o <Select> de combustível espera.
function normalizarCombustivel(raw?: string): string | null {
  if (!raw) return null
  const s = raw.toLowerCase()
  if (s.includes('flex') || s.includes('álcool/gas') || s.includes('alcool/gas')) return 'flex'
  if (s.includes('híbrid') || s.includes('hibrid')) return 'hibrido'
  if (s.includes('elétric') || s.includes('eletric')) return 'eletrico'
  if (s.includes('diesel')) return 'diesel'
  if (s.includes('etanol') || s.includes('álcool') || s.includes('alcool')) return 'etanol'
  if (s.includes('gasolina')) return 'gasolina'
  return null
}

// ─── Contratos (PDFs anexados ao veículo) ────────────────────────────────────
const MAX_CONTRATO_PDF_SIZE = 10 * 1024 * 1024 // 10MB

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * Botão "X" discreto dentro do input (mobile-friendly). Aparece só quando há valor.
 * Usa `rightAdornment` do <Input />, que já reserva `pr-12` no campo.
 */
function ClearMoneyButton({
  value,
  onClear,
  label,
}: {
  value: string
  onClear: () => void
  label: string
}) {
  if (!value) return null
  return (
    <button
      type="button"
      onClick={onClear}
      aria-label={`Limpar ${label}`}
      title="Limpar"
      className="flex h-9 w-9 min-w-[36px] items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 active:bg-neutral-200 transition-colors cursor-pointer"
    >
      <IconX size={14} stroke={2.5} />
    </button>
  )
}

type AbaForm = 'proprietario' | 'comprador' | 'veiculo'

const ABAS_FORM: { valor: AbaForm; label: string }[] = [
  { valor: 'proprietario', label: 'Proprietário' },
  { valor: 'comprador', label: 'Comprador' },
  { valor: 'veiculo', label: 'Veículo' },
]

type OrdemVeiculos =
  | 'cadastro' | 'aquisicao-recente' | 'aquisicao-antiga' | 'preco-menor' | 'preco-maior'
  | 'ano-novo' | 'ano-antigo' | 'km-menor' | 'marca'

const OPCOES_ORDEM: { valor: OrdemVeiculos; rotulo: string }[] = [
  { valor: 'aquisicao-recente', rotulo: 'Aquisição: mais recente' },
  { valor: 'aquisicao-antiga', rotulo: 'Aquisição: mais antiga' },
  { valor: 'cadastro', rotulo: 'Cadastro no sistema' },
  { valor: 'preco-menor', rotulo: 'Preço: menor primeiro' },
  { valor: 'preco-maior', rotulo: 'Preço: maior primeiro' },
  { valor: 'ano-novo', rotulo: 'Ano: mais novo' },
  { valor: 'ano-antigo', rotulo: 'Ano: mais antigo' },
  { valor: 'km-menor', rotulo: 'Quilometragem: menor' },
  { valor: 'marca', rotulo: 'Marca e modelo (A–Z)' },
]

export default function VeiculosClient({ currentUser, veiculos, ultimasQuitacoes = {}, resumos = {}, seguros = {} }: VeiculosClientProps) {
  const router = useRouter()
  const toast = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const currentRole = currentUser?.role
  const canEdit = temAcessoPagina(currentRole, currentUser?.permissions, 'veiculos')
  const [modoVisualizacao, setModoVisualizacao] = useModoVisualizacao('dashboard_veiculos_modo')

  // Estado do formulário
  const [showForm, setShowForm] = useState(false)
  // Sub-pasta ativa do formulário (Proprietário / Comprador / Veículo).
  const [abaForm, setAbaForm] = useState<AbaForm>('proprietario')
  const abaCls = (aba: AbaForm) => (abaForm === aba ? '' : 'hidden')
  // Campo obrigatório vazio numa sub-pasta escondida: abre a pasta e mostra o aviso.
  const irParaCampoInvalido = (e: React.FormEvent<HTMLFormElement>) => {
    const campo = e.target as HTMLElement
    const aba = campo.closest<HTMLElement>('[data-aba]')?.dataset.aba as AbaForm | undefined
    if (aba && aba !== abaForm) {
      setAbaForm(aba)
      setTimeout(() => (campo as HTMLInputElement).reportValidity?.(), 50)
    }
  }
  const [editingId, setEditingId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{
    type: 'success' | 'error'
    text: string
    /** Clientes com interesse ativo que casam com o veículo recém-cadastrado. */
    interessados?: InteressadoResumo[]
  } | null>(null)
  const [fieldErrors, setFieldErrors] = useState<VeiculoFieldErrors>({})

  // Cliente
  const [nomeCliente, setNomeCliente] = useState('')
  const [cpfCliente, setCpfCliente] = useState('')
  const [enderecoCliente, setEnderecoCliente] = useState('')
  const [cidadeCliente, setCidadeCliente] = useState('')
  const [telefoneCliente, setTelefoneCliente] = useState('')

  // Campos do veículo
  const [marca, setMarca] = useState('')
  const [modelo, setModelo] = useState('')
  const [ano, setAno] = useState('')
  const [cor, setCor] = useState('')
  const [quilometragem, setQuilometragem] = useState('')
  const [preco, setPreco] = useState('')
  const [precoComDesconto, setPrecoComDesconto] = useState('')
  const [tabelaFipe, setTabelaFipe] = useState('')
  const [cambio, setCambio] = useState('manual')
  const [combustivel, setCombustivel] = useState('flex')
  const [placa, setPlaca] = useState('')
  const [renavam, setRenavam] = useState('')
  const [searchingPlaca, setSearchingPlaca] = useState(false)
  const [descricao, setDescricao] = useState('')
  const [localizacaoSelect, setLocalizacaoSelect] = useState<'jau' | 'bauru' | 'outro'>('jau')
  const [outraCidade, setOutraCidade] = useState('')
  // Estado do veículo no estoque: Disponível (no site), Vendido (na seção
  // "Vendidos" do site por 30 dias) ou Privado (fora do site).
  const [estoqueEstado, setEstoqueEstado] = useState<EstoqueEstado>('disponivel')
  const [filtroCidade, setFiltroCidade] = useState<string>('')
  const [filtrosCarregados, setFiltrosCarregados] = useState(false)
  const [ordem, setOrdem] = useState<OrdemVeiculos>('aquisicao-recente')
  const [filtroBusca, setFiltroBusca] = useState<string>('')
  // Detalhes (somente leitura) e posição da lista, para voltar ao mesmo ponto depois de editar.
  const [detalhesId, setDetalhesId] = useState<string | null>(null)
  const scrollAntesDeEditarRef = useRef<number | null>(null)
  const idEditadoRef = useRef<string | null>(null)
  const resetFormRef = useRef<() => void>(() => {})
  const voltarParaListaRef = useRef<(id: string | null) => void>(() => {})

  // Zoom nas fotos do estoque (lightbox em tela cheia ao clicar na miniatura do card).
  const [lightbox, setLightbox] = useState<{ fotos: string[]; alt: string; index: number } | null>(null)

  // Financiamento
  const [banco, setBanco] = useState('')
  const [bancoCodigo, setBancoCodigo] = useState<string>('')
  const [quitacaoPercent, setQuitacaoPercent] = useState('')
  const [descontoPercent, setDescontoPercent] = useState('')
  const [bancoCnpjs, setBancoCnpjs] = useState('')
  const [valorEntrada, setValorEntrada] = useState('')
  const [parcelasRestantes, setParcelasRestantes] = useState('')
  const [parcelasAtraso, setParcelasAtraso] = useState('')
  // Dia em que o atraso foi informado: o sistema soma 1 por mês a partir dele.
  const [parcelasAtrasoEm, setParcelasAtrasoEm] = useState('')
  const [valorParcela, setValorParcela] = useState('')
  const [custoAcumulado, setCustoAcumulado] = useState('')
  // Preço pago para adquirir o veículo. Valor interno de custo — não entra em
  // débitos, propostas, PDF nem no site.
  const [precoAquisicao, setPrecoAquisicao] = useState('')
  const [custosExtras, setCustosExtras] = useState<Record<string, string>>({})
  const [dataAquisicao, setDataAquisicao] = useState('')
  const [canalAquisicao, setCanalAquisicao] = useState('')

  // Acessória
  const [telefonesAcessoria, setTelefonesAcessoria] = useState<string[]>([''])

  // Débitos do veículo
  const [debitos, setDebitos] = useState('')
  const [debitosItensSelecionados, setDebitosItensSelecionados] = useState<string[]>([])
  const [debitosValores, setDebitosValores] = useState<Record<string, string>>({})
  const debitosTotalCalculado = debitosItensSelecionados.reduce((acc, k) => {
    const raw = debitosValores[k] || ''
    if (!raw) return acc
    const num = parseFloat(raw.replace(/\./g, '').replace(',', '.')) || 0
    return acc + (Number.isFinite(num) && num > 0 ? num : 0)
  }, 0)
  const toggleDebito = (chave: string, on: boolean) => {
    setDebitosItensSelecionados((prev) => {
      if (on) return Array.from(new Set([...prev, chave]))
      return prev.filter((c) => c !== chave)
    })
    if (!on) {
      setDebitosValores((prev) => {
        const next = { ...prev }
        delete next[chave]
        return next
      })
    }
  }
  const setDebitoValor = (chave: string, raw: string) => {
    setDebitosValores((prev) => ({ ...prev, [chave]: raw }))
  }

  // Manutenções com baixa do veículo em edição — carregadas sob demanda no
  // handleEdit. Entram no "Custo efetivo total" como uma linha cada.
  const [manutencoesVeiculo, setManutencoesVeiculo] = useState<
    Array<{ id: string; tipo: string; custo: number }>
  >([])

  // Custo efetivo total = total de débitos + preço de aquisição + manutenções.
  // Só exibição — o servidor recalcula e persiste a partir das mesmas fontes.
  const debitosParaCusto =
    debitosItensSelecionados.length > 0 ? debitosTotalCalculado : parseMoney(debitos) || 0
  const precoAquisicaoNum = parseMoney(precoAquisicao) || 0
  const manutencoesTotalCusto = manutencoesVeiculo.reduce(
    (acc, m) => acc + (m.custo > 0 ? m.custo : 0),
    0,
  )
  const custosExtrasTotal = CUSTOS_EXTRAS.reduce(
    (acc, { chave }) => acc + (parseMoney(custosExtras[chave] || '') || 0),
    0,
  )
  const custoEfetivoTotal =
    debitosParaCusto + precoAquisicaoNum + custosExtrasTotal + manutencoesTotalCusto

  const [sellerName, setSellerName] = useState('')
  const [sellerCpf, setSellerCpf] = useState('')
  const [sellerBirthDate, setSellerBirthDate] = useState('')
  const [sellerCity, setSellerCity] = useState('')
  const [sellerPhone, setSellerPhone] = useState('')
  const [isVehicleInSellersName, setIsVehicleInSellersName] = useState<'yes' | 'no' | ''>('')
  const [registeredOwnerName, setRegisteredOwnerName] = useState('')



  // Fotos
  const [photos, setPhotos] = useState<PhotoPreview[]>([])
  const [uploadProgress, setUploadProgress] = useState(false)
  const [progressoFotos, setProgressoFotos] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  // Reorder drag state
  const dragIndexRef = useRef<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  // Foto aguardando confirmação de remoção (índice em `photos`). No mobile o
  // botão "X" fica sempre visível, então a confirmação evita toque acidental.
  const [photoToRemove, setPhotoToRemove] = useState<number | null>(null)

  // Contratos (PDFs anexados ao veículo) — ficam abaixo das fotos no formulário.
  // Em cadastro os PDFs ficam pendentes e sobem após o veículo ser criado;
  // em edição já lista os contratos existentes e permite remover na hora.
  const canManageContratos = temAcessoPagina(currentRole, currentUser?.permissions, 'contratos')
  const contratoInputRef = useRef<HTMLInputElement>(null)
  const [contratosExistentes, setContratosExistentes] = useState<VeiculoContrato[]>([])
  const [contratosLoading, setContratosLoading] = useState(false)
  const [novosContratos, setNovosContratos] = useState<
    { file: File; descricao: string; enviarJuridico: boolean; categoriaId: string }[]
  >([])
  const [categoriasContrato, setCategoriasContrato] = useState<ContratoCategoria[]>([])
  const [contratosUploadProgress, setContratosUploadProgress] = useState(false)
  const [removendoContratoId, setRemovendoContratoId] = useState<string | null>(null)

  // Delete
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deletePending, startDeleteTransition] = useTransition()

  const MAX_PHOTOS = 20

  // Salva o seletor Disponível/Vendido/Privado isoladamente (ver
  // setVeiculoEstoqueEstado em actions.ts) quando editando um veículo existente.
  const [estadoSaving, setEstadoSaving] = useState(false)
  const [vendaModalOpen, setVendaModalOpen] = useState(false)
  const [dataVenda, setDataVenda] = useState(() => dataParaInput())
  const [dataVendaSalvando, setDataVendaSalvando] = useState(false)
  const [precoVendaInput, setPrecoVendaInput] = useState('')
  const [destinoFin, setDestinoFin] = useState<'tudo' | 'parcelado' | 'nenhum'>('tudo')
  const [valorFinInput, setValorFinInput] = useState('')
  const [mesesFin, setMesesFin] = useState('12')
  const [vendaSaving, setVendaSaving] = useState(false)

  // ─── Photo handling ──────────────────────────────────────────────────────

  const addPhotos = useCallback((files: FileList | File[]) => {
    const newFiles = Array.from(files).filter(f => f.type.startsWith('image/'))
    const remaining = MAX_PHOTOS - photos.length
    const toAdd = newFiles.slice(0, remaining)

    const previews: PhotoPreview[] = toAdd.map(file => ({
      file,
      url: URL.createObjectURL(file),
    }))

    setPhotos(prev => [...prev, ...previews])
  }, [photos.length])

  const removePhoto = (index: number) => {
    setPhotos(prev => {
      const copy = [...prev]
      if (!copy[index].isExisting) {
        URL.revokeObjectURL(copy[index].url)
      }
      copy.splice(index, 1)
      return copy
    })
  }

  /** Reordenar sem arrastar: o toque no celular não dispara o arrastar-e-soltar do navegador. */
  const movePhoto = (from: number, to: number) => {
    setPhotos(prev => {
      if (to < 0 || to >= prev.length) return prev
      const copy = [...prev]
      const [moved] = copy.splice(from, 1)
      copy.splice(to, 0, moved)
      return copy
    })
  }

  const confirmRemovePhoto = () => {
    if (photoToRemove !== null) removePhoto(photoToRemove)
    setPhotoToRemove(null)
  }

  // ─── Photo reorder (drag within grid) ───────────────────────────────────

  const handlePhotoDragStart = (e: React.DragEvent, index: number) => {
    dragIndexRef.current = index
    e.dataTransfer.effectAllowed = 'move'
    // Prevent the drop-zone handler from triggering
    e.stopPropagation()
  }

  const handlePhotoDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = 'move'
    if (dragIndexRef.current !== null && dragIndexRef.current !== index) {
      setDragOverIndex(index)
    }
  }

  const handlePhotoDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault()
    e.stopPropagation()
    const fromIndex = dragIndexRef.current
    if (fromIndex === null || fromIndex === dropIndex) {
      dragIndexRef.current = null
      setDragOverIndex(null)
      return
    }
    setPhotos(prev => {
      const copy = [...prev]
      const [moved] = copy.splice(fromIndex, 1)
      copy.splice(dropIndex, 0, moved)
      return copy
    })
    dragIndexRef.current = null
    setDragOverIndex(null)
  }

  const handlePhotoDragEnd = () => {
    dragIndexRef.current = null
    setDragOverIndex(null)
  }

  // ─── Contratos (PDFs) ───────────────────────────────────────────────────

  const addContratos = useCallback((files: FileList | File[]) => {
    const aceitos: {
      file: File
      descricao: string
      enviarJuridico: boolean
      categoriaId: string
    }[] = []
    for (const file of Array.from(files)) {
      const isPdf =
        file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
      if (!isPdf) {
        toast.error(`"${file.name}" não é um PDF.`)
        continue
      }
      if (file.size > MAX_CONTRATO_PDF_SIZE) {
        toast.error(`"${file.name}" excede o limite de 10MB.`)
        continue
      }
      aceitos.push({ file, descricao: '', enviarJuridico: false, categoriaId: '' })
    }
    if (aceitos.length > 0) {
      setNovosContratos((prev) => [...prev, ...aceitos])
    }
  }, [toast])

  const removeNovoContrato = (index: number) => {
    setNovosContratos((prev) => prev.filter((_, i) => i !== index))
  }

  const setNovoContratoDescricao = (index: number, descricao: string) => {
    setNovosContratos((prev) =>
      prev.map((c, i) => (i === index ? { ...c, descricao } : c)),
    )
  }

  const setNovoContratoEnviarJuridico = (index: number, enviarJuridico: boolean) => {
    setNovosContratos((prev) =>
      prev.map((c, i) => (i === index ? { ...c, enviarJuridico } : c)),
    )
  }

  const setNovoContratoCategoria = (index: number, categoriaId: string) => {
    setNovosContratos((prev) =>
      prev.map((c, i) => (i === index ? { ...c, categoriaId } : c)),
    )
  }

  // Carrega as categorias de contrato quando o formulário do veículo abre.
  useEffect(() => {
    if (!showForm || !canManageContratos || categoriasContrato.length > 0) return
    let cancelado = false
    listarCategoriasContrato()
      .then((cats) => {
        if (!cancelado) setCategoriasContrato(cats)
      })
      .catch(() => {})
    return () => {
      cancelado = true
    }
  }, [showForm, canManageContratos, categoriasContrato.length])

  const handleRemoverContratoExistente = async (contratoId: string) => {
    if (!editingId) return
    setRemovendoContratoId(contratoId)
    try {
      const fd = new FormData()
      fd.set('veiculoId', editingId)
      fd.set('contratoId', contratoId)
      const res = await removerContratoVeiculoAction(fd)
      if (res.error) {
        toast.error(res.error)
        return
      }
      setContratosExistentes((prev) => prev.filter((c) => c.id !== contratoId))
      toast.success('Contrato removido.')
    } finally {
      setRemovendoContratoId(null)
    }
  }

  // ─── Drag & Drop ────────────────────────────────────────────────────────

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    if (e.dataTransfer.files?.length) {
      addPhotos(e.dataTransfer.files)
    }
  }

  // ─── Form Submit ─────────────────────────────────────────────────────────

  const resetForm = () => {
    setEditingId(null)
    setNomeCliente('')
    setCpfCliente('')
    setEnderecoCliente('')
    setCidadeCliente('')
    setSellerPhone('')
    setTelefoneCliente('')
    setMarca('')
    setModelo('')
    setAno('')
    setCor('')
    setQuilometragem('')
    setPrecoComDesconto('')
    setTabelaFipe('')
    setCambio('manual')
    setCombustivel('flex')
    setPlaca('')
    setRenavam('')
    setDescricao('')
    setLocalizacaoSelect('jau')
    setOutraCidade('')
    setEstoqueEstado('disponivel')
    setBanco('')
    setBancoCodigo('')
    setValorEntrada('')
    setParcelasRestantes('')
    setParcelasAtraso('')
    setParcelasAtrasoEm('')
    setValorParcela('')
    setCustoAcumulado('')
    setPrecoAquisicao('')
    setCustosExtras({})
    setDataAquisicao('')
    setCanalAquisicao('')
    setManutencoesVeiculo([])
    setTelefonesAcessoria([''])
    setDebitos('')
    setDebitosItensSelecionados([])
    setDebitosValores({})
    setSellerName('')
    setSellerCpf('')
    setSellerBirthDate('')
    setSellerCity('')
    setIsVehicleInSellersName('')
    setRegisteredOwnerName('')
    setFieldErrors({})
    photos.forEach(p => {
      if (!p.isExisting) URL.revokeObjectURL(p.url)
    })
    setPhotos([])
    setPhotoToRemove(null)
    setContratosExistentes([])
    setContratosLoading(false)
    setNovosContratos([])
  }

  // ─── Busca automática por placa (Sistema Puxa Placa) ────────────────────
  // Mesmo endpoint usado em /dashboard/consulta-fipe e /dashboard/propostas/nova.

  // Placa já consultada com sucesso ou já tentada — evita repetir a mesma
  // chamada a cada re-render enquanto o usuário mexe em outros campos.
  const placaJaBuscadaRef = useRef<string>('')

  const buscarDadosPlaca = useCallback(
    async (placaLimpa: string) => {
      setSearchingPlaca(true)
      try {
        const res = await fetch(`/api/consulta-placa?placa=${placaLimpa}`)
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}))
          throw new Error(errData.error || 'Não encontramos registro para a placa informada.')
        }

        const data = await res.json()
        if (data.marca) setMarca(String(data.marca).toUpperCase())
        if (data.modelo) setModelo(String(data.modelo).toUpperCase())
        if (data.anoModelo) setAno(String(data.anoModelo))
        if (data.cor) setCor(data.cor)
        if (data.renavam) setRenavam(maskRenavam(data.renavam))
        if (data.valorFipe) setTabelaFipe(moneyFromNumber(data.valorFipe))
        const combustivelNormalizado = normalizarCombustivel(data.combustivel)
        if (combustivelNormalizado) setCombustivel(combustivelNormalizado)

        if (data.rouboFurto && data.rouboFurto !== 'NAO' && data.rouboFurto !== '') {
          toast.error(
            `Status retornado: ${data.rouboFurto}. Proceda com cautela antes de cadastrar.`,
            'Ocorrência de roubo/furto',
          )
        } else {
          toast.success(
            'Marca, modelo, ano, cor, combustível, FIPE e Renavam preenchidos automaticamente.',
            'Placa encontrada',
          )
        }
      } catch (err: any) {
        // Permite tentar de novo assim que o campo mudar (mesmo que volte pro
        // mesmo valor), já que essa tentativa falhou.
        placaJaBuscadaRef.current = ''
        toast.error(err.message || 'Erro ao consultar a placa.', 'Falha na busca')
      } finally {
        setSearchingPlaca(false)
      }
    },
    [toast],
  )

  // Assim que a placa fica completa e válida, busca sozinha — sem precisar
  // clicar em nada. Debounce de 600ms pra não disparar a cada tecla enquanto
  // o usuário ainda está digitando/corrigindo. Só roda ao cadastrar um veículo
  // novo — em edição (`editingId` setado) os dados já salvos não devem ser
  // sobrescritos silenciosamente por uma consulta externa.
  useEffect(() => {
    if (editingId) return
    const placaLimpa = placaSemMascara(placa)
    if (!PLACA_REGEX.test(placaLimpa)) {
      placaJaBuscadaRef.current = ''
      return
    }
    if (placaJaBuscadaRef.current === placaLimpa) return

    const timer = setTimeout(() => {
      placaJaBuscadaRef.current = placaLimpa
      buscarDadosPlaca(placaLimpa)
    }, 600)

    return () => clearTimeout(timer)
  }, [placa, editingId, buscarDadosPlaca])

  // Fora do fluxo da página para o fundo escurecido cobrir a tela inteira.
  const emJanela = (no: React.ReactNode) => (editingId ? createPortal(no, document.body) : no)

  // Edição abre como janela sobre a lista: trava a rolagem do fundo e Esc fecha.
  useEffect(() => {
    if (!editingId || !showForm) return
    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      setShowForm(false)
      resetFormRef.current()
      voltarParaListaRef.current(idEditadoRef.current)
    }
    window.addEventListener('keydown', aoTeclar)
    return () => {
      document.body.style.overflow = overflowAnterior
      window.removeEventListener('keydown', aoTeclar)
    }
  }, [editingId, showForm])

  const handleEdit = useCallback((veiculo: Veiculo) => {
    if (scrollAntesDeEditarRef.current == null) scrollAntesDeEditarRef.current = window.scrollY
    idEditadoRef.current = veiculo.id
    setDetalhesId(null)
    setEditingId(veiculo.id)
    setShowForm(true)
    setMessage(null)
    setFieldErrors({})

    setNomeCliente((veiculo.nomeCliente || '').toUpperCase())
    setCpfCliente(veiculo.cpfCliente || '')
    setEnderecoCliente(veiculo.enderecoCliente || '')
    setCidadeCliente(veiculo.cidadeCliente || '')
    setTelefoneCliente(veiculo.telefoneCliente || '')
    setMarca((veiculo.marca || '').toUpperCase())
    setModelo((veiculo.modelo || '').toUpperCase())
    setAno(String(veiculo.ano))
    setCor(veiculo.cor || '')
    setQuilometragem(veiculo.quilometragem !== null ? String(veiculo.quilometragem) : '')
    setPreco(veiculo.preco ? formatCurrency(veiculo.preco).replace('R$', '').trim() : '')
    setPrecoComDesconto(veiculo.precoComDesconto ? formatCurrency(veiculo.precoComDesconto).replace('R$', '').trim() : '')
    setTabelaFipe(veiculo.tabelaFipe ? formatCurrency(veiculo.tabelaFipe).replace('R$', '').trim() : '')
    setCambio(veiculo.cambio || 'manual')
    setCombustivel(veiculo.combustivel || 'flex')
    setPlaca(veiculo.placa || '')
    setRenavam(veiculo.renavam || '')
    setDescricao(veiculo.descricao || '')
    
    if (veiculo.localizacao === 'Jaú/SP') setLocalizacaoSelect('jau')
    else if (veiculo.localizacao === 'Bauru/SP') setLocalizacaoSelect('bauru')
    else {
      setLocalizacaoSelect('outro')
      setOutraCidade(veiculo.localizacao)
    }

    setEstoqueEstado(estoqueEstadoDe(veiculo))
    setDataVenda(dataParaInput(veiculo.vendidoEm))
    setBanco(veiculo.banco || '')
    setBancoCodigo(veiculo.bancoCodigo || '')
    setQuitacaoPercent(
      veiculo.quitacaoPercent != null ? String(veiculo.quitacaoPercent) : '',
    )
    setDescontoPercent(
      veiculo.descontoPercent != null ? String(veiculo.descontoPercent) : '',
    )
    setBancoCnpjs(Array.isArray(veiculo.bancoCnpjs) ? veiculo.bancoCnpjs.join('\n') : '')
    setValorEntrada(
      veiculo.valorEntrada !== null && veiculo.valorEntrada !== undefined
        ? String(veiculo.valorEntrada)
        : '',
    )
    setParcelasRestantes(veiculo.parcelasRestantes !== null ? String(veiculo.parcelasRestantes) : '')
    setParcelasAtraso(veiculo.parcelasAtraso != null ? String(veiculo.parcelasAtraso) : '')
    setParcelasAtrasoEm(veiculo.parcelasAtrasoEm ?? '')
    setValorParcela(veiculo.valorParcela ? formatCurrency(veiculo.valorParcela).replace('R$', '').trim() : '')
    setCustoAcumulado(veiculo.custoAcumulado ? formatCurrency(veiculo.custoAcumulado).replace('R$', '').trim() : '')
    setPrecoAquisicao(
      veiculo.precoAquisicao ? formatCurrency(veiculo.precoAquisicao).replace('R$', '').trim() : '',
    )
    setCustosExtras(
      Object.fromEntries(
        CUSTOS_EXTRAS.map(({ chave }) => {
          const v = veiculo[chave]
          return [chave, v ? formatCurrency(v).replace('R$', '').trim() : '']
        }),
      ),
    )
    setDataAquisicao(veiculo.dataAquisicao ?? '')
    setCanalAquisicao(veiculo.canalAquisicao ?? '')
    setTelefonesAcessoria(
      veiculo.telefonesAcessoria?.length
        ? veiculo.telefonesAcessoria.map(maskPhone)
        : [veiculo.telefoneAcessoria ? maskPhone(veiculo.telefoneAcessoria) : ''],
    )
    setDebitos(veiculo.debitos ? formatCurrency(veiculo.debitos).replace('R$', '').trim() : '')
    if (Array.isArray(veiculo.debitosItens) && veiculo.debitosItens.length > 0) {
      setDebitosItensSelecionados(veiculo.debitosItens.map((i) => i.chave))
      const valores: Record<string, string> = {}
      for (const item of veiculo.debitosItens) {
        const num = Number(item.valor) || 0
        if (num > 0) {
          valores[item.chave] = num.toFixed(2).replace('.', ',')
        }
      }
      setDebitosValores(valores)
    } else {
      setDebitosItensSelecionados([])
      setDebitosValores({})
    }
    setSellerName((veiculo.sellerName || '').toUpperCase())
    setSellerCpf(veiculo.sellerCpf || '')
    setSellerBirthDate(veiculo.sellerBirthDate || '')
    setSellerCity(veiculo.sellerCity || '')
    setSellerPhone(veiculo.sellerPhone ? maskPhone(veiculo.sellerPhone) : '')
    setIsVehicleInSellersName(veiculo.isVehicleInSellersName !== undefined && veiculo.isVehicleInSellersName !== null ? (veiculo.isVehicleInSellersName ? 'yes' : 'no') : '')
    setRegisteredOwnerName((veiculo.registeredOwnerName || '').toUpperCase())

    const loadedPhotos = (veiculo.fotos || []).map(url => ({
      url,
      isExisting: true
    }))
    setPhotos(loadedPhotos)

    // Contratos (PDFs) já anexados a este veículo.
    setNovosContratos([])
    setContratosExistentes([])
    if (canManageContratos) {
      setContratosLoading(true)
      listarContratosVeiculoAction(veiculo.id)
        .then((lista) => setContratosExistentes(lista))
        .catch(() => setContratosExistentes([]))
        .finally(() => setContratosLoading(false))
    }

    // Manutenções com baixa do veículo — compõem o custo efetivo total.
    setManutencoesVeiculo([])
    listarManutencoesVeiculo(veiculo.id)
      .then((lista) => setManutencoesVeiculo(lista))
      .catch(() => setManutencoesVeiculo([]))

  }, [canManageContratos])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Todo contrato anexado precisa de um tipo antes de salvar.
    if (novosContratos.some((c) => !c.categoriaId)) {
      toast.error('Escolha o tipo de cada contrato anexado.')
      return
    }

    setLoading(true)
    setMessage(null)
    setFieldErrors({})

    try {
      // 1. Upload das fotos NOVAS
      const newPhotos = photos.filter(p => !p.isExisting)
      const photoUrls: string[] = []

      if (newPhotos.length > 0) {
        setUploadProgress(true)
        // Uma foto por requisição, já reduzida no aparelho: fotos de celular juntas passavam do limite do servidor.
        for (const [i, p] of newPhotos.entries()) {
          setProgressoFotos(`Enviando foto ${i + 1} de ${newPhotos.length}...`)
          const arquivo = await comprimirFoto(p.file!)
          let erroEnvio = ''
          if (arquivo.size > FOTO_TAMANHO_MAX_ENVIO) {
            erroEnvio = `A foto "${p.file!.name}" é muito grande (${(arquivo.size / 1048576).toFixed(1)} MB). Use uma foto menor.`
          } else {
            const photoFormData = new FormData()
            photoFormData.append('photos', arquivo)
            const uploadResult = await uploadVehiclePhotos(photoFormData).catch(() => ({ error: `Não foi possível enviar a foto "${p.file!.name}". Verifique a conexão e tente de novo.`, urls: undefined }))
            if (uploadResult.error) erroEnvio = uploadResult.error
            else photoUrls.push(...(uploadResult.urls || []))
          }
          if (erroEnvio) {
            setUploadProgress(false)
            setMessage({ type: 'error', text: erroEnvio })
            toast.error(erroEnvio)
            setLoading(false)
            return
          }
        }
        setUploadProgress(false)
      }

      // 2. Criar veículo
      const formData = new FormData()
      // Cliente
      formData.append('nomeCliente', nomeCliente)
      formData.append('cpfCliente', onlyDigits(cpfCliente))
      formData.append('enderecoCliente', enderecoCliente)
      formData.append('cidadeCliente', cidadeCliente)
      formData.append('telefoneCliente', onlyDigits(telefoneCliente))
      // Veículo
      formData.append('marca', marca)
      formData.append('modelo', modelo)
      formData.append('ano', ano)
      formData.append('cor', cor)
      formData.append('quilometragem', quilometragem)
      formData.append('preco', preco ? String(parseMoney(preco) || 0) : '')
      formData.append('precoComDesconto', precoComDesconto ? String(parseMoney(precoComDesconto) || 0) : '')
      formData.append('tabelaFipe', tabelaFipe ? String(parseMoney(tabelaFipe) || '') : '')
      formData.append('cambio', cambio)
      formData.append('combustivel', combustivel)
      formData.append('placa', placa.toUpperCase().replace(/[^A-Z0-9]/g, ''))
      formData.append('renavam', onlyDigits(renavam))
      const localizacaoValor = localizacaoSelect === 'outro' ? (outraCidade.trim() || 'Jaú/SP') : (localizacaoSelect === 'bauru' ? 'Bauru/SP' : 'Jaú/SP')
      formData.append('descricao', descricao)
      formData.append('localizacao', localizacaoValor)
      formData.append('estoqueEstado', estoqueEstado)
      if (estoqueEstado === 'vendido') formData.append('dataVenda', dataVenda)
      // Fallback de compat pro caminho legado de createVehicle.
      formData.append('publico', String(estoqueEstado !== 'privado'))

      let newPhotoIndex = 0
      const fotosFinalStr = JSON.stringify(photos.map(p => {
        if (p.isExisting) return p.url
        return photoUrls[newPhotoIndex++]
      }))
      formData.append('fotos', fotosFinalStr)

      // Financiamento
      formData.append('banco', banco)
      formData.append('bancoCodigo', bancoCodigo)
      formData.append('quitacaoPercent', quitacaoPercent)
      formData.append('descontoPercent', descontoPercent)
      formData.append('bancoCnpjs', bancoCnpjs)
      formData.append('valorEntrada', valorEntrada ? String(parseMoney(valorEntrada) || 0) : '')
      formData.append('parcelasRestantes', parcelasRestantes)
      formData.append('parcelasAtraso', parcelasAtraso)
      formData.append('parcelasAtrasoEm', parcelasAtrasoEm)
      formData.append('valorParcela', valorParcela ? String(parseMoney(valorParcela) || 0) : '')
      formData.append('custoAcumulado', custoAcumulado ? String(parseMoney(custoAcumulado) || 0) : '')
      formData.append('precoAquisicao', precoAquisicao ? String(parseMoney(precoAquisicao) || 0) : '')
      for (const { chave } of CUSTOS_EXTRAS) {
        const n = parseMoney(custosExtras[chave] || '') || 0
        formData.append(chave, n > 0 ? String(n) : '')
      }
      formData.append('dataAquisicao', dataAquisicao)
      formData.append('canalAquisicao', canalAquisicao)
      // Acessória
      telefonesAcessoria
        .map(onlyDigits)
        .filter(Boolean)
        .forEach((t) => formData.append('telefonesAcessoria', t))
      // Débitos
      formData.append('debitos', debitos ? String(parseMoney(debitos) || 0) : '')
      if (debitosItensSelecionados.length > 0) {
        const itens = debitosItensSelecionados.map((chave) => {
          const def = getDebitoDefinicao(chave)
          const raw = debitosValores[chave] || ''
          const num = raw ? parseFloat(raw.replace(/\./g, '').replace(',', '.')) || 0 : 0
          return {
            chave,
            valor: num,
            label: def?.label ?? chave,
          }
        })
        formData.append('debitosItens', JSON.stringify(itens))
      } else {
        formData.append('debitosItens', '')
      }
      formData.append('sellerName', sellerName)
      formData.append('sellerCpf', sellerCpf)
      formData.append('sellerBirthDate', sellerBirthDate)
      formData.append('sellerCity', sellerCity)
      formData.append('sellerPhone', onlyDigits(sellerPhone))
      if (isVehicleInSellersName) {
        formData.append('isVehicleInSellersName', isVehicleInSellersName === 'yes' ? 'true' : 'false')
      }
      formData.append('registeredOwnerName', registeredOwnerName)

      let result
      if (editingId) {
        result = await updateVehicle(editingId, formData)
      } else {
        result = await createVehicle(formData)
      }

      if (result.error) {
        if (result.fieldErrors) {
          setFieldErrors(result.fieldErrors)
        }
        setMessage({ type: 'error', text: result.error })
      } else {
        // 3. Anexar contratos (PDFs) pendentes agora que o veículo existe.
        const vehicleId = editingId || result.veiculo?.id
        if (novosContratos.length > 0 && vehicleId) {
          setContratosUploadProgress(true)
          let falhas = 0
          for (const { file, descricao, enviarJuridico, categoriaId } of novosContratos) {
            const res = await anexarContratoVeiculo({
              veiculoId: vehicleId,
              file,
              categoriaId,
              descricao: descricao.trim() || null,
              enviarJuridico,
            })
            if (res.error) falhas++
          }
          setContratosUploadProgress(false)
          if (falhas > 0) {
            toast.error(
              `${falhas} contrato(s) não puderam ser anexados. O veículo foi salvo — tente anexá-los novamente na edição.`,
            )
          }
        }

        setMessage({
          type: 'success',
          text: result.success || (editingId ? 'Veículo atualizado!' : 'Veículo cadastrado!'),
          interessados: result.interessados,
        })
        toast.success(result.success || (editingId ? 'Veículo atualizado.' : 'Veículo cadastrado.'))
        resetForm()
        setShowForm(false)
        router.refresh()
        voltarParaALista(editingId ?? result.veiculo?.id ?? null)
      }
    } catch (err: any) {
      const texto = err.message || 'Erro inesperado.'
      setMessage({ type: 'error', text: texto })
      toast.error(texto)
    } finally {
      setLoading(false)
      setUploadProgress(false)
      setContratosUploadProgress(false)
    }
  }

  // Define Disponível/Vendido/Privado. Se o veículo já existe, salva na hora
  // (sem depender da validade dos outros campos do formulário); se é um veículo
  // novo ainda não salvo, só ajusta o estado local — vai junto no create.
  const handleSetEstoqueEstado = async (novo: EstoqueEstado) => {
    if (novo === estoqueEstado) return
    const anterior = estoqueEstado

    if (!editingId) {
      if (novo === 'vendido' && !dataVenda) setDataVenda(dataParaInput())
      setEstoqueEstado(novo)
      return
    }

    // Veículo já cadastrado → "Vendido" pede o preço de venda num modal; o
    // estado só muda quando a venda é confirmada (confirmarVenda).
    if (novo === 'vendido') {
      setPrecoVendaInput(maskMoney(preco))
      setDestinoFin('tudo')
      setValorFinInput('')
      setMesesFin('12')
      setDataVenda(dataParaInput())
      setVendaModalOpen(true)
      return
    }

    setEstoqueEstado(novo)
    setEstadoSaving(true)
    setMessage(null)
    try {
      const result = await setVeiculoEstoqueEstado(editingId, novo)
      if (result.error) {
        setEstoqueEstado(anterior) // reverte
        setMessage({ type: 'error', text: result.error })
      } else {
        setMessage({ type: 'success', text: result.success || 'Estado atualizado!' })
        router.refresh()
      }
    } catch (err: any) {
      setEstoqueEstado(anterior)
      setMessage({ type: 'error', text: err.message || 'Erro ao atualizar o estado do veículo.' })
    } finally {
      setEstadoSaving(false)
    }
  }

  // Veículo já vendido: corrige a data da venda na hora (sem passar pelo resto do formulário).
  const salvarDataVenda = async () => {
    if (!editingId || !dataVenda) return
    setDataVendaSalvando(true)
    try {
      const result = await atualizarDataVenda(editingId, dataVenda)
      if (result.error) toast.error(result.error)
      else {
        toast.success(result.success || 'Data da venda atualizada.')
        router.refresh()
      }
    } catch (err: any) {
      toast.error(err.message || 'Erro ao atualizar a data da venda.')
    } finally {
      setDataVendaSalvando(false)
    }
  }

  // Venda: preço informado no modal → lucro = venda − custo efetivo total.
  const precoVendaNum = parseMoney(precoVendaInput) || 0
  const lucroVenda = precoVendaNum - custoEfetivoTotal
  const lucroVendaPercent = custoEfetivoTotal > 0 ? (lucroVenda / custoEfetivoTotal) * 100 : null

  const confirmarVenda = async () => {
    if (!editingId) return
    if (!(precoVendaNum > 0)) {
      toast.error('Informe o preço de venda.')
      return
    }
    const valorFinNum = parseMoney(valorFinInput) || 0
    const mesesNum = parseInt(mesesFin, 10)
    if (destinoFin === 'parcelado') {
      if (!(valorFinNum > 0) || valorFinNum > precoVendaNum) {
        toast.error('Informe o valor a lançar (até o preço de venda).')
        return
      }
      if (!(mesesNum >= 2 && mesesNum <= 60)) {
        toast.error('Informe de 2 a 60 meses.')
        return
      }
    }
    setVendaSaving(true)
    try {
      const result = await registrarVendaVeiculo(
        editingId,
        precoVendaNum,
        dataVenda,
        destinoFin === 'parcelado'
          ? { modo: 'parcelado', valor: valorFinNum, meses: mesesNum }
          : { modo: destinoFin },
      )
      if (result.error) {
        toast.error(result.error)
      } else {
        setEstoqueEstado('vendido')
        setVendaModalOpen(false)
        setMessage({ type: 'success', text: result.success || 'Veículo vendido!' })
        router.refresh()
      }
    } catch (err: any) {
      toast.error(err.message || 'Erro ao registrar a venda.')
    } finally {
      setVendaSaving(false)
    }
  }

  // Depois de salvar ou cancelar a edição, volta ao ponto da lista onde o usuário estava.
  const voltarParaALista = (id: string | null) => {
    const y = scrollAntesDeEditarRef.current
    scrollAntesDeEditarRef.current = null
    idEditadoRef.current = null
    if (y == null) return
    setTimeout(() => {
      window.scrollTo({ top: y })
      if (!id) return
      const el = document.querySelector<HTMLElement>(`[data-veiculo-id="${id}"]`)
      el?.animate([{ backgroundColor: 'rgba(16,185,129,0.18)' }, { backgroundColor: 'transparent' }], { duration: 1800 })
    }, 120)
  }

  resetFormRef.current = resetForm
  voltarParaListaRef.current = voltarParaALista

  // ─── Delete ──────────────────────────────────────────────────────────────

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleteLoading(true)
    try {
      const result = await deleteVehicle(deleteId)
      if (result.error) {
        setMessage({ type: 'error', text: result.error })
      } else {
        setMessage({ type: 'success', text: result.success || 'Removido!' })
        router.refresh()
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Erro ao deletar.' })
    } finally {
      setDeleteId(null)
      setDeleteLoading(false)
    }
  }

  // ─── Helpers de formatação ───────────────────────────────────────────────

  const formatCurrency = (value: number | null | undefined) => {
    if (value == null || Number.isNaN(value)) return '—'
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
  }

  const cidadesDisponiveis = useMemo(() => {
    const set = new Set<string>()
    veiculos.forEach((v) => {
      if (v.localizacao) set.add(v.localizacao)
    })
    return Array.from(set)
  }, [veiculos])

  const totalDisponiveis = useMemo(
    () => veiculos.filter((v) => estoqueEstadoDe(v) === 'disponivel').length,
    [veiculos],
  )
  const totalVendidos = useMemo(
    () => veiculos.filter((v) => estoqueEstadoDe(v) === 'vendido').length,
    [veiculos],
  )

  const veiculosFiltrados = useMemo(() => {
    const filtrados = veiculos.filter((v) => {
      if (filtroCidade && v.localizacao !== filtroCidade) return false
      return casaBusca(filtroBusca, [
        v.marca,
        v.modelo,
        `${v.marca} ${v.modelo}`,
        v.placa,
        v.nomeCliente,
        v.cpfCliente,
        v.sellerName,
        v.sellerCpf,
      ])
    })
    if (ordem === 'cadastro') return filtrados
    const texto = (a: string, b: string) => a.localeCompare(b, 'pt-BR')
    // Valores ausentes (sem data, sem preço...) vão sempre para o fim, em qualquer sentido.
    const porCampo = <T extends string | number>(pegar: (v: Veiculo) => T | null | undefined, sentido: 1 | -1) =>
      [...filtrados].sort((x, y) => {
        const a = pegar(x)
        const b = pegar(y)
        if (a == null || a === '') return b == null || b === '' ? 0 : 1
        if (b == null || b === '') return -1
        const cmp = typeof a === 'string' ? texto(a, b as string) : (a as number) - (b as number)
        return cmp * sentido
      })
    switch (ordem) {
      case 'aquisicao-recente': return porCampo((v) => v.dataAquisicao, -1)
      case 'aquisicao-antiga': return porCampo((v) => v.dataAquisicao, 1)
      case 'preco-menor': return porCampo((v) => v.preco, 1)
      case 'preco-maior': return porCampo((v) => v.preco, -1)
      case 'ano-novo': return porCampo((v) => v.ano, -1)
      case 'ano-antigo': return porCampo((v) => v.ano, 1)
      case 'km-menor': return porCampo((v) => v.quilometragem, 1)
      case 'marca': return porCampo((v) => `${v.marca} ${v.modelo}`, 1)
    }
  }, [veiculos, filtroCidade, filtroBusca, ordem])

  // Filtros da lista sobrevivem a F5, a sair e voltar e a fechar a aba.
  // Só grava depois de ler o que estava salvo, senão os valores padrão sobrescrevem a escolha.
  // Layout effect: restaura antes da tela ser pintada, para a lista não "piscar" na ordem padrão.
  useLayoutEffect(() => {
    try {
      const salvo = JSON.parse(localStorage.getItem('veiculos:filtros') ?? 'null')
      if (salvo && typeof salvo === 'object') {
        if (typeof salvo.busca === 'string') setFiltroBusca(salvo.busca)
        if (typeof salvo.cidade === 'string') setFiltroCidade(salvo.cidade)
        if (OPCOES_ORDEM.some((o) => o.valor === salvo.ordem)) setOrdem(salvo.ordem)
      }
    } catch {
      // storage indisponível: a lista simplesmente começa sem filtros.
    }
    setFiltrosCarregados(true)
  }, [])
  useEffect(() => {
    if (!filtrosCarregados) return
    try {
      localStorage.setItem('veiculos:filtros', JSON.stringify({ busca: filtroBusca, cidade: filtroCidade, ordem }))
    } catch {
      // ignora
    }
  }, [filtrosCarregados, filtroBusca, filtroCidade, ordem])

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <Breadcrumb
              items={[
                { label: 'Dashboard', href: '/dashboard' },
                { label: 'Veículos' },
              ]}
            />
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-neutral-950">
              Gerenciar Veículos
            </h1>
          </div>

          {canEdit && (
            <Button
              variant={showForm ? 'secondary' : 'liberty'}
              leftIcon={!showForm ? <IconPlus size={16} stroke={2.5} /> : undefined}
              onClick={() => {
                if (showForm) {
                  resetForm()
                  setShowForm(false)
                  voltarParaALista(idEditadoRef.current)
                } else {
                  setShowForm(true)
                  setMessage(null)
                }
              }}
            >
              {showForm ? 'Cancelar' : 'Novo Veículo'}
            </Button>
          )}
        </div>

        {/* Mensagem */}
        {message && (
          <div
            className={`mb-6 rounded-lg p-4 text-sm font-medium ${
              message.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {message.text}
            {message.interessados && message.interessados.length > 0 && (
              <div className="mt-3 border-t border-emerald-200 pt-3">
                <p className="font-bold">
                  {message.interessados.length} cliente{message.interessados.length === 1 ? '' : 's'} com interesse
                  nesse carro — ofereça:
                </p>
                <ul className="mt-1 space-y-0.5 font-normal">
                  {message.interessados.map((i) => (
                    <li key={i.id}>
                      {i.clienteNome} · {i.clienteTelefone}
                    </li>
                  ))}
                </ul>
                <Link href="/dashboard/interesses" className="mt-2 inline-block font-bold underline">
                  Ver interesses
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Formulário de Cadastro / Edição */}
        {showForm && canEdit && emJanela(
          <div
            className={editingId ? 'fixed inset-0 z-[70] overflow-y-auto bg-black/50 p-3 backdrop-blur-sm sm:p-8' : undefined}
            role={editingId ? 'dialog' : undefined}
            aria-modal={editingId ? true : undefined}
            aria-label={editingId ? 'Editar veículo' : undefined}
          >
          <div className={`rounded-xl border border-neutral-200 bg-white p-6 shadow-xs ${editingId ? 'mx-auto max-w-6xl' : 'mb-8'}`}>
            <h2 className="text-lg font-semibold text-neutral-900 mb-6">
              {editingId ? 'Editar Veículo' : 'Cadastrar Novo Veículo'}
            </h2>

            <form
              onSubmit={handleSubmit}
              onInvalidCapture={irParaCampoInvalido}
              autoComplete="off"
              className="space-y-10"
            >

              {/* Sub-pastas do formulário */}
              <div
                role="tablist"
                aria-label="Seções do veículo"
                className="sticky top-0 z-10 -mx-6 -mt-2 flex gap-1 overflow-x-auto border-b border-neutral-200 bg-white px-6 py-2"
              >
                {ABAS_FORM.map((a) => (
                  <button
                    key={a.valor}
                    type="button"
                    role="tab"
                    aria-selected={abaForm === a.valor}
                    onClick={() => setAbaForm(a.valor)}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      abaForm === a.valor ? 'bg-neutral-950 text-white' : 'bg-neutral-100 text-neutral-600'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>

              {/* ─── Comprador ──────────────────────────────────────── */}
              <div data-aba="comprador" className={abaCls('comprador')}>
                <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-3">
                  Dados do Comprador
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    id="nomeCliente"
                    label="Nome"
                    value={nomeCliente}
                    onChange={(e) => setNomeCliente(e.target.value.toUpperCase())}
                    placeholder="Nome do comprador"
                    autoComplete="off"
                  />
                  <Input
                    id="cpfCliente"
                    label="CPF"
                    value={cpfCliente}
                    onChange={(e) => setCpfCliente(maskCPFCNPJ(e.target.value))}
                    placeholder="000.000.000-00"
                    autoComplete="off"
                    inputMode="numeric"
                    mask="cpfCnpj"
                    error={fieldErrors.cpfCliente}
                  />
                  <Input
                    id="enderecoCliente"
                    label="Endereço"
                    value={enderecoCliente}
                    onChange={(e) => setEnderecoCliente(e.target.value)}
                    placeholder="Rua, número, bairro"
                    autoComplete="off"
                  />
                  <Input
                    id="cidadeCliente"
                    label="Cidade"
                    value={cidadeCliente}
                    onChange={(e) => setCidadeCliente(e.target.value)}
                    placeholder="Ex: Jaú/SP"
                    autoComplete="off"
                  />
                  <Input
                    id="telefoneCliente"
                    label="Telefone"
                    value={telefoneCliente}
                    onChange={(e) => setTelefoneCliente(maskPhone(e.target.value))}
                    placeholder="(00) 00000-0000"
                    autoComplete="off"
                    inputMode="tel"
                    mask="phone"
                    error={fieldErrors.telefoneCliente}
                  />
                </div>
                {editingId ? (
                  <DocumentosComprador veiculoId={editingId} />
                ) : (
                  <p className="mt-6 text-xs text-neutral-500">
                    Salve o veículo para enviar o contrato de venda e o CRLV do comprador.
                  </p>
                )}
              </div>

              {/* ─── Veículo ────────────────────────────────────────── */}
              <div data-aba="veiculo" className={abaCls('veiculo')}>
                <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-3">
                  Veículo
                </h3>

                {/* Linha 1: Marca, Modelo, Ano */}
                <div className="grid gap-4 sm:grid-cols-3">
                  <Input
                    id="marca"
                    label="Marca"
                    required
                    value={marca}
                    onChange={(e) => setMarca(e.target.value.toUpperCase())}
                    placeholder="Ex: Toyota"
                    autoComplete="off"
                    error={fieldErrors.marca}
                  />
                  <Input
                    id="modelo"
                    label="Modelo"
                    required
                    value={modelo}
                    onChange={(e) => setModelo(e.target.value.toUpperCase())}
                    placeholder="Ex: Corolla XEi"
                    autoComplete="off"
                    error={fieldErrors.modelo}
                  />
                  <Input
                    id="ano"
                    label="Ano"
                    type="number"
                    required
                    min="1900"
                    max={new Date().getFullYear() + 1}
                    value={ano}
                    onChange={(e) => setAno(e.target.value)}
                    placeholder="2024"
                    inputMode="numeric"
                    error={fieldErrors.ano}
                  />
                </div>

                {/* Linha 2: Cor, Quilometragem, Tabela FIPE */}
                <div className="grid gap-x-6 gap-y-4 sm:grid-cols-3 mt-6">
                  <Input
                    id="cor"
                    label="Cor"
                    value={cor}
                    onChange={(e) => setCor(e.target.value)}
                    placeholder="Ex: Prata"
                    autoComplete="off"
                  />
                  <Input
                    id="quilometragem"
                    label="Quilometragem"
                    type="number"
                    min="0"
                    value={quilometragem}
                    onChange={(e) => setQuilometragem(e.target.value)}
                    placeholder="Ex: 45000"
                    inputMode="numeric"
                    error={fieldErrors.quilometragem}
                  />
                  <Input
                    id="tabelaFipe"
                    label="Tabela FIPE (R$)"
                    type="text"
                    inputMode="decimal"
                    value={tabelaFipe}
                    onChange={(e) => setTabelaFipe(maskMoney(e.target.value))}
                    placeholder="R$ 0,00"
                    leftIcon={<IconCash size={14} />}
                    error={fieldErrors.tabelaFipe}
                    rightAdornment={
                      tabelaFipe ? (
                        <ClearMoneyButton
                          value={tabelaFipe}
                          onClear={() => setTabelaFipe('')}
                          label="Tabela FIPE"
                        />
                      ) : undefined
                    }
                  />
                </div>

                {/* Estado no estoque — todo veículo fica na mesma coleção; o
                    seletor controla se e onde ele aparece no site.
                    "Vendido" vence a visibilidade: aparece na seção "Vendidos"
                    do site por 30 dias e depois é apagado automaticamente. */}
                <div className="mt-6">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-neutral-700">Estado no estoque</span>
                    {estadoSaving && (
                      <span className="text-xs text-neutral-400">Salvando…</span>
                    )}
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="Estado do veículo no estoque"
                    className="mt-2 inline-flex rounded-lg border border-neutral-200 bg-neutral-50 p-1"
                  >
                    {([
                      { valor: 'disponivel', label: 'Disponível', ativo: 'bg-emerald-500 text-white' },
                      { valor: 'vendido', label: 'Vendido', ativo: 'bg-amber-500 text-white' },
                      { valor: 'privado', label: 'Privado', ativo: 'bg-neutral-800 text-white' },
                    ] as const).map((opt) => (
                      <button
                        key={opt.valor}
                        type="button"
                        role="radio"
                        aria-checked={estoqueEstado === opt.valor}
                        onClick={() => handleSetEstoqueEstado(opt.valor)}
                        disabled={estadoSaving}
                        className={[
                          'rounded-md px-3 py-1.5 text-xs font-bold uppercase tracking-wider',
                          'transition-colors duration-200 ease-out',
                          'focus:outline-none focus-visible:ring-2 focus-visible:ring-liberty/40',
                          'disabled:cursor-wait disabled:opacity-70',
                          estoqueEstado === opt.valor
                            ? opt.ativo
                            : 'text-neutral-500 hover:text-neutral-800',
                        ].join(' ')}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  {estoqueEstado === 'vendido' && (
                    <>
                      <p className="mt-1.5 text-xs text-amber-700">
                        Fica na seção “Vendidos” do site por 30 dias e depois vai automaticamente para Privado.
                      </p>
                      <div className="mt-3 flex max-w-xs items-end gap-2">
                        <div className="flex-1">
                          <Input
                            id="dataVenda"
                            label="Data da venda"
                            type="date"
                            max={dataParaInput()}
                            value={dataVenda}
                            onChange={(e) => setDataVenda(e.target.value)}
                          />
                        </div>
                        {editingId && (
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={salvarDataVenda}
                            loading={dataVendaSalvando}
                            disabled={!dataVenda}
                          >
                            Salvar data
                          </Button>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* Linha 3: Valor da Venda, Câmbio, Combustível */}
                <div className="grid gap-x-6 gap-y-4 sm:grid-cols-3 mt-6">
                  <Input
                    id="preco"
                    label="Valor da venda (R$)"
                    type="text"
                    inputMode="decimal"
                    value={preco}
                    onChange={(e) => setPreco(maskMoney(e.target.value))}
                    placeholder="R$ 0,00"
                    leftIcon={<IconCash size={14} />}
                    error={fieldErrors.preco}
                    rightAdornment={
                      preco ? (
                        <ClearMoneyButton
                          value={preco}
                          onClear={() => setPreco('')}
                          label="Valor da venda"
                        />
                      ) : undefined
                    }
                  />
                  <Select
                    id="cambio"
                    label="Câmbio"
                    value={cambio}
                    onChange={(e) => setCambio(e.target.value)}
                  >
                    {CAMBIO_OPCOES.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </Select>
                  <Select
                    id="combustivel"
                    label="Combustível"
                    value={combustivel}
                    onChange={(e) => setCombustivel(e.target.value)}
                  >
                    {COMBUSTIVEL_OPCOES.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </Select>
                </div>

                {/* Linha 3.5: Preço com desconto (Para) */}
                <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 mt-6">
                  <Input
                    id="precoComDesconto"
                    label="Preço com desconto — opcional"
                    type="text"
                    inputMode="decimal"
                    value={precoComDesconto}
                    onChange={(e) => setPrecoComDesconto(maskMoney(e.target.value))}
                    placeholder="R$ 0,00"
                    leftIcon={<IconCash size={14} />}
                    error={fieldErrors.precoComDesconto}
                    rightAdornment={
                      precoComDesconto ? (
                        <ClearMoneyButton
                          value={precoComDesconto}
                          onClear={() => setPrecoComDesconto('')}
                          label="Preço com desconto"
                        />
                      ) : undefined
                    }
                  />
                  <p className="self-center text-xs text-neutral-500 leading-snug">
                    Preencha para exibir o preço antigo riscado e o percentual de desconto
                    na vitrine pública. Deixe vazio para não destacar.
                  </p>
                </div>

                {/* Linha 4: Placa, Renavam, Unidade */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mt-6">
                  <Input
                    id="placa"
                    label="Placa"
                    value={placa}
                    onChange={(e) => setPlaca(maskPlate(e.target.value))}
                    placeholder="ABC-1D23"
                    autoComplete="off"
                    error={fieldErrors.placa}
                    rightAdornment={
                      editingId ? undefined : searchingPlaca ? (
                        <IconLoader2 size={16} className="animate-spin text-liberty" />
                      ) : PLACA_REGEX.test(placaSemMascara(placa)) ? (
                        <button
                          type="button"
                          onClick={() => {
                            placaJaBuscadaRef.current = ''
                            buscarDadosPlaca(placaSemMascara(placa))
                          }}
                          title="Buscar novamente"
                          className="text-neutral-400 hover:text-liberty transition-colors cursor-pointer"
                        >
                          <IconSearch size={15} stroke={2.2} />
                        </button>
                      ) : undefined
                    }
                    hint={editingId ? undefined : 'Completando a placa, marca, modelo, ano, cor, combustível e FIPE são preenchidos sozinhos.'}
                  />
                  <Input
                    id="renavam"
                    label="Renavam"
                    value={renavam}
                    onChange={(e) => setRenavam(maskRenavam(e.target.value))}
                    placeholder="00000000000"
                    autoComplete="off"
                    inputMode="numeric"
                    error={fieldErrors.renavam}
                  />
                  <Select
                    id="localizacao"
                    label="Unidade / Cidade *"
                    required
                    value={localizacaoSelect}
                    onChange={(e) => setLocalizacaoSelect(e.target.value as 'jau' | 'bauru' | 'outro')}
                  >
                    <option value="jau">Jaú/SP</option>
                    <option value="bauru">Bauru/SP</option>
                    <option value="outro">Outra cidade...</option>
                  </Select>
                </div>

                {localizacaoSelect === 'outro' && (
                  <div className="mt-4 max-w-md">
                    <Input
                      id="outraCidade"
                      label="Nome da Cidade"
                      required
                      value={outraCidade}
                      onChange={(e) => setOutraCidade(e.target.value)}
                      placeholder="Ex: São Carlos/SP, Botucatu/SP"
                    />
                  </div>
                )}

                {/* Descrição */}
                <Textarea
                  id="descricao"
                  label="Descrição"
                  rows={3}
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Detalhes sobre o veículo, opcionais, revisões, etc."
                  containerClassName="mt-4"
                />
              </div>

              {/* ─── Financiamento ──────────────────────────────────── */}
              <div data-aba="veiculo" className={abaCls('veiculo')}>
                <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-3">
                  Financiamento
                </h3>

                {/* Banco */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Select
                    id="bancoCodigo"
                    label="Banco"
                    value={bancoCodigo}
                    onChange={(e) => {
                      const v = e.target.value
                      setBancoCodigo(v)
                      // Auto-preenche dados da tabela de bancos.
                      const info = getBancoByCodigo(v)
                      if (info) {
                        setBanco(info.nome)
                        setQuitacaoPercent(
                          info.quitacaoPercent != null
                            ? String(info.quitacaoPercent)
                            : '',
                        )
                        setDescontoPercent(
                          info.descontoPercent != null
                            ? String(info.descontoPercent)
                            : '',
                        )
                        setBancoCnpjs(info.cnpjs.join('\n'))
                      } else if (v === 'outro' || v === '') {
                        setBanco('')
                        setQuitacaoPercent('')
                        setDescontoPercent('')
                        setBancoCnpjs('')
                      }
                    }}
                  >
                    <option value="">Selecione…</option>
                    {BANCOS.map((b) => (
                      <option key={b.codigo} value={b.codigo}>
                        {bancoOptionLabel(b)}
                      </option>
                    ))}
                    <option value="outro">Outro</option>
                  </Select>

                  {bancoCodigo === 'outro' && (
                    <Input
                      id="banco"
                      label="Nome do banco"
                      value={banco}
                      onChange={(e) => setBanco(e.target.value)}
                      placeholder="Ex: Banco Pan"
                      autoComplete="off"
                    />
                  )}

                  {bancoCodigo && bancoCodigo !== 'outro' && bancoCodigo !== '' && (
                    <div className="sm:col-span-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <Input
                        id="quitacaoPercent"
                        label="% Quitação"
                        type="text"
                        inputMode="decimal"
                        value={quitacaoPercent}
                        onChange={(e) => setQuitacaoPercent(e.target.value)}
                        placeholder="Ex: 70"
                        leftIcon={<span className="text-[10px] font-bold text-neutral-500">%</span>}
                        hint="Pré-preenchido pela tabela do banco."
                      />
                      <Input
                        id="descontoPercent"
                        label="% Desconto"
                        type="text"
                        inputMode="decimal"
                        value={descontoPercent}
                        onChange={(e) => setDescontoPercent(e.target.value)}
                        placeholder="Ex: 80"
                        leftIcon={<span className="text-[10px] font-bold text-neutral-500">%</span>}
                        hint="Pré-preenchido pela tabela do banco."
                      />
                      <div className="sm:col-span-2 lg:col-span-1">
                        <label
                          htmlFor="bancoCnpjs"
                          className="block text-[10px] font-extrabold uppercase tracking-[0.2em] text-neutral-500 mb-1.5"
                        >
                          CNPJs do banco
                        </label>
                        <textarea
                          id="bancoCnpjs"
                          value={bancoCnpjs}
                          onChange={(e) => setBancoCnpjs(e.target.value)}
                          rows={2}
                          placeholder="00.000.000/0001-00"
                          className="w-full rounded-xl border border-neutral-200 bg-white hover:border-neutral-300 focus:outline-none focus:border-liberty focus:ring-4 focus:ring-liberty/15 px-3.5 py-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 transition-colors"
                        />
                        <p className="mt-1.5 text-xs text-neutral-500">
                          Um por linha. Pré-preenchido; ajuste se necessário.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2 sm:col-span-2 lg:grid-cols-3">
                    <Input
                      id="valorEntrada"
                      label="Entrada (R$)"
                      type="text"
                      inputMode="decimal"
                      value={valorEntrada}
                      onChange={(e) => setValorEntrada(maskMoney(e.target.value))}
                      placeholder="R$ 0,00"
                      leftIcon={<IconCash size={14} />}
                      error={fieldErrors.valorEntrada}
                      rightAdornment={
                        valorEntrada ? (
                          <ClearMoneyButton
                            value={valorEntrada}
                            onClear={() => setValorEntrada('')}
                            label="Entrada"
                          />
                        ) : undefined
                      }
                    />

                    <Input
                      id="parcelasRestantes"
                      label="Parcelas restantes"
                      type="number"
                      min="0"
                      value={parcelasRestantes}
                      onChange={(e) => setParcelasRestantes(e.target.value)}
                      placeholder="Ex: 24"
                      inputMode="numeric"
                      error={fieldErrors.parcelasRestantes}
                    />

                    <Input
                      id="parcelasAtraso"
                      label="Parcelas em atraso hoje"
                      type="number"
                      min="0"
                      value={parcelasAtraso}
                      onChange={(e) => {
                        setParcelasAtraso(e.target.value)
                        setParcelasAtrasoEm(new Date().toLocaleDateString('en-CA'))
                      }}
                      placeholder="Ex: 3"
                      inputMode="numeric"
                      error={fieldErrors.parcelasAtraso}
                      hint={
                        parcelasAtrasoEm
                          ? `Informado em ${formatDate(parcelasAtrasoEm)}. O sistema soma 1 por mês a partir dessa data.`
                          : 'O sistema soma 1 por mês a partir do dia do cadastro.'
                      }
                    />
                  </div>
                </div>

                {/* Valor da parcela + custo acumulado (legados) */}
                <div className="grid gap-4 sm:grid-cols-2 mt-4">
                  <Input
                    id="valorParcela"
                    label="Valor da parcela atual (R$)"
                    type="text"
                    inputMode="decimal"
                    value={valorParcela}
                    onChange={(e) => setValorParcela(maskMoney(e.target.value))}
                    placeholder="R$ 0,00"
                    leftIcon={<IconCash size={14} />}
                    error={fieldErrors.valorParcela}
                    rightAdornment={
                      valorParcela ? (
                        <ClearMoneyButton
                          value={valorParcela}
                          onClear={() => setValorParcela('')}
                          label="Valor da parcela"
                        />
                      ) : undefined
                    }
                  />
                  <Input
                    id="custoAcumulado"
                    label="Custo acumulado (R$)"
                    type="text"
                    inputMode="decimal"
                    value={custoAcumulado}
                    onChange={(e) => setCustoAcumulado(maskMoney(e.target.value))}
                    placeholder="R$ 0,00"
                    leftIcon={<IconCash size={14} />}
                    error={fieldErrors.custoAcumulado}
                    rightAdornment={
                      custoAcumulado ? (
                        <ClearMoneyButton
                          value={custoAcumulado}
                          onClear={() => setCustoAcumulado('')}
                          label="Custo acumulado"
                        />
                      ) : undefined
                    }
                  />
                </div>
              </div>

              {/* ─── Acessória ──────────────────────────────────────── */}
              <div data-aba="veiculo" className={abaCls('veiculo')}>
                <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-3">
                Assessoria de Cobrança
                </h3>
                <div className="grid gap-4">
                  {telefonesAcessoria.map((tel, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <div className="flex-1">
                        <Input
                          id={`telefoneAcessoria-${i}`}
                          label={
                            telefonesAcessoria.length > 1
                              ? `Telefone da acessória ${i + 1}`
                              : 'Telefone da acessória'
                          }
                          value={tel}
                          onChange={(e) =>
                            setTelefonesAcessoria((prev) =>
                              prev.map((t, j) => (j === i ? maskPhone(e.target.value) : t)),
                            )
                          }
                          placeholder="(00) 00000-0000"
                          autoComplete="off"
                          inputMode="tel"
                          mask="phone"
                          error={
                            onlyDigits(tel) && onlyDigits(tel).length < 10
                              ? fieldErrors.telefoneAcessoria
                              : undefined
                          }
                        />
                      </div>
                      {telefonesAcessoria.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setTelefonesAcessoria((prev) => prev.filter((_, j) => j !== i))
                          }
                          title="Remover telefone"
                          aria-label="Remover telefone"
                          className="mt-[26px] flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-neutral-200 text-neutral-400 hover:text-red-600 hover:border-red-200 transition-colors cursor-pointer"
                        >
                          <IconX size={16} stroke={2.2} />
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setTelefonesAcessoria((prev) => [...prev, ''])}
                    className="inline-flex w-fit items-center gap-1.5 text-xs font-bold text-liberty-deep hover:text-liberty transition-colors cursor-pointer"
                  >
                    <IconPlus size={14} stroke={2.5} />
                    Adicionar telefone
                  </button>
                </div>

                {/* Quitação estimada (parcela × restantes × (1 − % desconto)) */}
                <div className="mt-4 rounded-lg border border-neutral-200 bg-neutral-50/60 p-3">
                  <QuitacaoEstimadaLinha
                    valorParcela={parseMoney(valorParcela)}
                    parcelasRestantes={parseInt(parcelasRestantes || '0', 10)}
                    descontoPercent={parseFloat(descontoPercent.replace(',', '.'))}
                  />
                </div>

                {editingId && ultimasQuitacoes[editingId] && (
                  <div className="mt-4 rounded-lg border border-neutral-200 bg-neutral-50/60 p-3">
                    <UltimaQuitacaoLinha veiculoId={editingId} quitacao={ultimasQuitacoes[editingId]} />
                  </div>
                )}
              </div>

              {/* ─── Débitos do Veículo ─────────────────────────────── */}
              <div data-aba="veiculo" className={abaCls('veiculo')}>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider">
                    Débitos do Veículo
                  </h3>
                  {debitosItensSelecionados.length > 0 && (
                    <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-800">
                      Total: {formatCurrency(debitosTotalCalculado)}
                    </span>
                  )}
                </div>
                <ul className="space-y-2">
                  {DEBITOS.map((d) => {
                    const ativo = debitosItensSelecionados.includes(d.chave)
                    const valor = debitosValores[d.chave] || ''
                    return (
                      <li
                        key={d.chave}
                        className={
                          'flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center ' +
                          (ativo
                            ? 'border-amber-300 bg-amber-50/40'
                            : 'border-neutral-200 bg-white')
                        }
                      >
                        <label className="flex flex-1 items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={ativo}
                            onChange={(e) =>
                              toggleDebito(d.chave, e.target.checked)
                            }
                            className="h-4 w-4 shrink-0 rounded border-neutral-300 text-amber-600 focus:ring-amber-500"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-neutral-900">
                              {d.label}
                            </p>
                            {d.descricao && (
                              <p className="text-[10px] text-neutral-500">
                                {d.descricao}
                              </p>
                            )}
                          </div>
                        </label>
                        <div className="relative w-full sm:w-40">
                          <span
                            aria-hidden
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none text-xs font-bold"
                          >
                            R$
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={valor}
                            disabled={!ativo}
                            onChange={(e) =>
                              setDebitoValor(d.chave, maskMoney(e.target.value))
                            }
                            placeholder="0,00"
                            className={
                              'w-full rounded-lg border py-1.5 pl-9 pr-2 text-xs font-semibold transition-colors focus:outline-none ' +
                              (ativo
                                ? 'border-neutral-200 bg-white text-neutral-900 focus:border-liberty focus:ring-2 focus:ring-liberty/15'
                                : 'border-neutral-200 bg-neutral-50 text-neutral-400 cursor-not-allowed')
                            }
                          />
                        </div>
                      </li>
                    )
                  })}
                </ul>
                {/* Campo legado (caso o usuário queira digitar valor total manual) — escondido por padrão,
                    mas mantido para compatibilidade caso não haja itens marcados. */}
                {debitosItensSelecionados.length === 0 && (
                  <Textarea
                    id="debitos"
                    label="Débitos (texto livre)"
                    rows={3}
                    value={debitos}
                    onChange={(e) => setDebitos(e.target.value)}
                    placeholder="Descreva manualmente os débitos do veículo."
                    error={fieldErrors.debitos}
                    containerClassName="mt-3"
                  />
                )}
              </div>

              {/* ─── Preço de Aquisição ────────────────────────────── */}
              <div data-aba="veiculo" className={abaCls('veiculo')}>
                <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-3">
                  Preço de Aquisição
                </h3>
                <Input
                  id="precoAquisicao"
                  label="Preço de aquisição (R$)"
                  type="text"
                  inputMode="decimal"
                  value={precoAquisicao}
                  onChange={(e) => setPrecoAquisicao(maskMoney(e.target.value))}
                  placeholder="R$ 0,00"
                  leftIcon={<IconCash size={14} />}
                  error={fieldErrors.precoAquisicao}
                  rightAdornment={
                    precoAquisicao ? (
                      <ClearMoneyButton
                        value={precoAquisicao}
                        onClear={() => setPrecoAquisicao('')}
                        label="Preço de aquisição"
                      />
                    ) : undefined
                  }
                />
                <div className="mt-3 sm:w-1/2">
                  <Input
                    id="dataAquisicao"
                    label="Data de chegada / aquisição (opcional)"
                    hint="Se não informar, vale a data do cadastro no sistema."
                    type="date"
                    value={dataAquisicao}
                    onChange={(e) => setDataAquisicao(e.target.value)}
                    error={fieldErrors.dataAquisicao}
                    // No iOS o input de data tem largura mínima própria e pode vazar.
                    className="min-w-0 appearance-none"
                  />
                </div>
                <div className="mt-3 sm:w-1/2">
                  <Select
                    id="canalAquisicao"
                    label="Canal de aquisição"
                    value={canalAquisicao}
                    onChange={(e) => setCanalAquisicao(e.target.value)}
                  >
                    <option value="">Não informado</option>
                    {CANAIS_AQUISICAO.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </Select>
                </div>
                <p className="mt-2 text-[10px] text-neutral-500">
                  Valor pago e data da compra do veículo. Uso interno — não entra no total de
                  débitos e não aparece em propostas, PDF ou no site. A data é usada nas métricas
                  do Financeiro (sem ela, conta a data de cadastro).
                </p>
              </div>

              {/* ─── Custo efetivo total ───────────────────────────── */}
              <div data-aba="veiculo" className={abaCls('veiculo')}>
                <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-3">
                  Custo efetivo total
                </h3>
                <div className="mb-3 grid gap-3 sm:grid-cols-2">
                  {CUSTOS_EXTRAS.map(({ chave, label }) => (
                    <Input
                      key={chave}
                      id={chave}
                      label={`${label} (R$)`}
                      type="text"
                      inputMode="decimal"
                      value={custosExtras[chave] || ''}
                      onChange={(e) =>
                        setCustosExtras((prev) => ({ ...prev, [chave]: maskMoney(e.target.value) }))
                      }
                      placeholder="R$ 0,00"
                      leftIcon={<IconCash size={14} />}
                    />
                  ))}
                </div>
                <div className="rounded-lg border border-neutral-200 bg-neutral-50/60 p-4">
                  <dl className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <dt className="text-neutral-500">Débitos do veículo</dt>
                      <dd className="font-semibold text-neutral-800 tabular-nums">
                        {formatCurrency(debitosParaCusto)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-neutral-500">Preço de aquisição</dt>
                      <dd className="font-semibold text-neutral-800 tabular-nums">
                        {formatCurrency(precoAquisicaoNum)}
                      </dd>
                    </div>
                    {CUSTOS_EXTRAS.map(({ chave, label }) => {
                      const valor = parseMoney(custosExtras[chave] || '') || 0
                      return valor > 0 ? (
                        <div key={chave} className="flex items-center justify-between">
                          <dt className="text-neutral-500">{label}</dt>
                          <dd className="font-semibold text-neutral-800 tabular-nums">
                            {formatCurrency(valor)}
                          </dd>
                        </div>
                      ) : null
                    })}
                    {manutencoesVeiculo.map((m) => (
                      <div key={m.id} className="flex items-center justify-between gap-3">
                        <dt className="min-w-0 truncate text-neutral-500">
                          Manutenção — {m.tipo}
                        </dt>
                        <dd className="shrink-0 font-semibold text-neutral-800 tabular-nums">
                          {formatCurrency(m.custo)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-3 flex items-center justify-between border-t border-neutral-200 pt-3">
                    <span className="text-xs font-bold text-neutral-900 uppercase tracking-wider">
                      Custo efetivo total
                    </span>
                    <span className="text-sm font-extrabold text-liberty tabular-nums">
                      {formatCurrency(custoEfetivoTotal)}
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-[10px] text-neutral-500">
                  Soma automática de débitos do veículo + preço de aquisição + cartório,
                  documentação, seguro e outros custos + manutenções com baixa. O transporte entra
                  como "Translado" nos débitos. Uso interno — não aparece em propostas, PDF ou no site.
                </p>
              </div>

              {/* ─── Dados do Vendedor ──────────────────────────────────────────── */}
              <div data-aba="proprietario" className={abaCls('proprietario')}>
                <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-3">
                  Dados do Vendedor
                </h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      id="sellerName"
                      label="Nome do vendedor"
                      value={sellerName}
                      onChange={(e) => setSellerName(e.target.value.toUpperCase())}
                      placeholder="Nome completo"
                      autoComplete="off"
                    />
                    <Input
                      id="sellerCpf"
                      label="CPF do vendedor"
                      value={sellerCpf}
                      onChange={(e) => setSellerCpf(maskCPFCNPJ(e.target.value))}
                      placeholder="000.000.000-00"
                      autoComplete="off"
                      inputMode="numeric"
                    />
                    <Input
                      id="sellerBirthDate"
                      label="Data de nascimento"
                      value={sellerBirthDate}
                      onChange={(e) => setSellerBirthDate(e.target.value)}
                      type="date"
                      autoComplete="off"
                    />
                    <Input
                      id="sellerCity"
                      label="Cidade"
                      value={sellerCity}
                      onChange={(e) => setSellerCity(e.target.value)}
                      placeholder="Ex: Jaú/SP"
                      autoComplete="off"
                    />
                    <Input
                      id="sellerPhone"
                      label="Telefone"
                      value={sellerPhone}
                      onChange={(e) => setSellerPhone(maskPhone(e.target.value))}
                      placeholder="(00) 00000-0000"
                      autoComplete="off"
                      inputMode="tel"
                      mask="phone"
                      error={fieldErrors.sellerPhone}
                    />
                  </div>

                  {/* Veículo no nome do vendedor? */}
                  <div className="mt-4">
                    <p className="block text-xs font-semibold text-neutral-700 mb-2">
                      O veículo está no nome do vendedor?
                    </p>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setIsVehicleInSellersName('yes')}
                        className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-[background-color,border-color,color] duration-200 cursor-pointer ${
                          isVehicleInSellersName === 'yes'
                            ? 'border-liberty bg-liberty/10 text-liberty-deep'
                            : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300'
                        }`}
                      >
                        Sim
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsVehicleInSellersName('no')}
                        className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-[background-color,border-color,color] duration-200 cursor-pointer ${
                          isVehicleInSellersName === 'no'
                            ? 'border-red-400 bg-red-50 text-red-600'
                            : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300'
                        }`}
                      >
                        Não
                      </button>
                    </div>

                    {isVehicleInSellersName === 'no' && (
                      <div className="mt-3">
                        <Input
                          id="registeredOwnerName"
                          label="Nome de quem está registrado o veículo"
                          value={registeredOwnerName}
                          onChange={(e) => setRegisteredOwnerName(e.target.value.toUpperCase())}
                          placeholder="Nome completo do proprietário registrado"
                          autoComplete="off"
                        />
                      </div>
                    )}
                  </div>
                </div>

              {/* ─── Upload de Fotos ────────────────────────────────── */}
              <div data-aba="veiculo" className={abaCls('veiculo')}>
                <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-2">
                  Fotos ({photos.length}/{MAX_PHOTOS})
                </label>

                {/* Área de Drop */}
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`relative cursor-pointer rounded-lg border-2 border-dashed p-6 text-center transition-[background-color,border-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    isDragging
                      ? 'border-neutral-900 bg-neutral-100'
                      : 'border-neutral-300 hover:border-neutral-400 hover:bg-neutral-50'
                  } ${photos.length >= MAX_PHOTOS ? 'opacity-50 pointer-events-none' : ''}`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) addPhotos(e.target.files)
                      e.target.value = ''
                    }}
                  />
                  <IconUpload className="mx-auto mb-2 text-neutral-400" size={32} stroke={1.5} />
                  <p className="text-sm text-neutral-600 font-medium">
                    Arraste as fotos aqui ou <span className="text-neutral-950 underline">clique para selecionar</span>
                  </p>
                  <p className="text-xs text-neutral-400 mt-1">
                    JPG, PNG ou WebP • Máximo {MAX_PHOTOS} fotos
                  </p>
                </div>

                {/* Preview das Fotos */}
                {photos.length > 0 && (
                  <div className="mt-4 grid grid-cols-3 sm:grid-cols-5 gap-3">
                    {photos.map((photo, index) => (
                      <div
                        key={photo.url}
                        draggable
                        onDragStart={(e) => handlePhotoDragStart(e, index)}
                        onDragOver={(e) => handlePhotoDragOver(e, index)}
                        onDrop={(e) => handlePhotoDrop(e, index)}
                        onDragEnd={handlePhotoDragEnd}
                        className={`group relative aspect-square rounded-lg overflow-hidden border-2 bg-neutral-100 transition-[border-color,box-shadow,opacity,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-grab active:cursor-grabbing select-none ${
                          dragOverIndex === index
                            ? 'border-neutral-900 scale-105 shadow-lg'
                            : dragIndexRef.current === index
                            ? 'border-dashed border-neutral-400 opacity-50'
                            : 'border-neutral-200'
                        }`}
                      >
                        <Image
                          src={photo.url}
                          alt={`Foto ${index + 1}`}
                          fill
                          className="object-cover pointer-events-none"
                          unoptimized
                        />
                        {/* Drag handle hint */}
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                          <div className="bg-black/40 rounded-md p-1.5">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                              <path d="M9 3h1M9 9h1M9 15h1M9 21h1M15 3h1M15 9h1M15 15h1M15 21h1" strokeLinecap="round"/>
                            </svg>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setPhotoToRemove(index) }}
                          aria-label={`Remover foto ${index + 1}`}
                          className="absolute top-1.5 right-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white p-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer z-10"
                        >
                          <IconX size={14} stroke={2.5} />
                        </button>
                        {index === 0 && (
                          <span className="absolute bottom-1 left-1 rounded bg-black/60 text-white text-[9px] font-bold px-1.5 py-0.5 uppercase tracking-wider">
                            Capa
                          </span>
                        )}
                        {index > 0 && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); movePhoto(index, 0) }}
                            aria-label={`Tornar a foto ${index + 1} a capa`}
                            title="Tornar capa"
                            className="absolute top-1.5 left-1.5 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white transition-opacity hover:bg-black/80 sm:h-7 sm:w-7"
                          >
                            <IconStar size={14} stroke={2.5} />
                          </button>
                        )}
                        <div className="absolute bottom-1 right-1 z-10 flex gap-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={(e) => { e.stopPropagation(); movePhoto(index, index - 1) }}
                            aria-label={`Mover a foto ${index + 1} para antes`}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-30 sm:h-7 sm:w-7"
                          >
                            <IconArrowLeft size={14} stroke={2.5} />
                          </button>
                          <button
                            type="button"
                            disabled={index === photos.length - 1}
                            onClick={(e) => { e.stopPropagation(); movePhoto(index, index + 1) }}
                            aria-label={`Mover a foto ${index + 1} para depois`}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-30 sm:h-7 sm:w-7"
                          >
                            <IconArrowRight size={14} stroke={2.5} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {photos.length > 1 && (
                  <p className="mt-2 text-[11px] text-neutral-400 flex items-center gap-1">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 3h1M9 9h1M9 15h1M9 21h1M15 3h1M15 9h1M15 15h1M15 21h1" strokeLinecap="round"/></svg>
                    Arraste as fotos ou use as setas para reordenar. A primeira imagem será a capa. A estrela torna a foto a capa.
                  </p>
                )}
              </div>

              {/* ─── Contratos do Veículo (PDFs) ────────────────────── */}
              {canManageContratos && (
                <div data-aba="veiculo" className={abaCls('veiculo')}>
                  <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-2">
                    Contratos do Veículo
                  </label>
                  <p className="text-xs text-neutral-500 mb-2">
                    Anexe PDFs de contrato de compra/venda, aditivos ou termos
                    relacionados a este veículo.
                    {!editingId && ' Os arquivos são enviados após salvar o veículo.'}
                  </p>

                  {/* Área de Drop */}
                  <div
                    onClick={() => contratoInputRef.current?.click()}
                    className="relative cursor-pointer rounded-lg border-2 border-dashed border-neutral-300 hover:border-neutral-400 hover:bg-neutral-50 p-6 text-center transition-[background-color,border-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
                  >
                    <input
                      ref={contratoInputRef}
                      type="file"
                      accept="application/pdf"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files) addContratos(e.target.files)
                        e.target.value = ''
                      }}
                    />
                    <IconFileText className="mx-auto mb-2 text-neutral-400" size={32} stroke={1.5} />
                    <p className="text-sm text-neutral-600 font-medium">
                      Clique para selecionar os PDFs
                    </p>
                    <p className="text-xs text-neutral-400 mt-1">
                      Apenas PDF • Máximo 10MB por arquivo
                    </p>
                  </div>

                  {/* Contratos já anexados (edição) */}
                  {contratosLoading && (
                    <p className="mt-3 flex items-center gap-2 text-xs text-neutral-500">
                      <IconLoader2 size={14} className="animate-spin" stroke={2.2} />
                      Carregando contratos anexados…
                    </p>
                  )}
                  {!contratosLoading && editingId && contratosExistentes.length === 0 && (
                    <p className="mt-3 text-xs text-neutral-400">
                      Nenhum contrato anexado a este veículo ainda.
                    </p>
                  )}
                  {contratosExistentes.length > 0 && (
                    <ul className="mt-4 space-y-2">
                      {contratosExistentes.map((c) => (
                        <li
                          key={c.id}
                          className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white p-3"
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-500">
                            <IconFileText size={16} stroke={2.2} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-neutral-900" title={c.fileName}>
                              {c.fileName}
                            </p>
                            <p className="mt-0.5 text-[11px] text-neutral-500">
                              {formatDateTime(c.uploadedAt)} · {formatBytes(c.size)}
                            </p>
                            {c.descricao && (
                              <p className="mt-0.5 text-xs italic text-neutral-500">{c.descricao}</p>
                            )}
                          </div>
                          <a
                            href={`/api/veiculos/${editingId}/contratos/${c.id}/pdf`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 hover:bg-neutral-100 px-2.5 py-1.5 text-xs font-semibold text-neutral-700 transition-colors"
                          >
                            Baixar
                          </a>
                          <button
                            type="button"
                            onClick={() => handleRemoverContratoExistente(c.id)}
                            disabled={removendoContratoId === c.id}
                            aria-label={`Remover ${c.fileName}`}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50 btn-danger-soft"
                          >
                            {removendoContratoId === c.id
                              ? <IconLoader2 size={14} className="animate-spin" stroke={2.2} />
                              : <IconTrash size={14} stroke={2.2} />}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Novos contratos pendentes de envio */}
                  {novosContratos.length > 0 && (
                    <ul className="mt-4 space-y-2">
                      {novosContratos.map((c, index) => (
                        <li
                          key={`${c.file.name}-${index}`}
                          className="rounded-lg border border-neutral-200 bg-neutral-50 p-3"
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-neutral-500 border border-neutral-200">
                              <IconFileText size={16} stroke={2.2} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-neutral-900" title={c.file.name}>
                                {c.file.name}
                              </p>
                              <p className="mt-0.5 text-[11px] text-neutral-500">
                                {formatBytes(c.file.size)} · pendente de envio
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeNovoContrato(index)}
                              aria-label={`Remover ${c.file.name}`}
                              className="inline-flex items-center rounded-lg border border-neutral-200 hover:bg-neutral-100 p-1.5 text-neutral-500 transition-colors cursor-pointer"
                            >
                              <IconX size={14} stroke={2.5} />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={c.descricao}
                            onChange={(e) => setNovoContratoDescricao(index, e.target.value)}
                            placeholder="Descrição (opcional)"
                            className="mt-2 w-full rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-neutral-400"
                          />
                          <Select
                            value={c.categoriaId}
                            onChange={(e) =>
                              setNovoContratoCategoria(index, e.target.value)
                            }
                            disabled={categoriasContrato.length === 0}
                            aria-label="Tipo de contrato"
                            containerClassName="mt-2"
                            className={`px-3 py-1.5 text-xs ${
                              c.categoriaId ? 'border-neutral-200' : 'border-amber-300'
                            }`}
                          >
                            <option value="" disabled>
                              {categoriasContrato.length === 0
                                ? 'Carregando tipos…'
                                : 'Tipo de contrato *'}
                            </option>
                            {categoriasContrato.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.nome}
                              </option>
                            ))}
                          </Select>
                          <label
                            className={`mt-2 flex items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors cursor-pointer ${
                              c.enviarJuridico
                                ? 'border-liberty/40 bg-liberty/5'
                                : 'border-neutral-200 bg-white hover:bg-neutral-50'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={c.enviarJuridico}
                              onChange={(e) =>
                                setNovoContratoEnviarJuridico(index, e.target.checked)
                              }
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-neutral-300 text-liberty-deep focus:ring-liberty/40 cursor-pointer"
                            />
                            <span className="flex flex-col">
                              <span className="font-semibold text-neutral-800">
                                Adicionar ao Jurídico
                              </span>
                              <span className="text-[11px] text-neutral-500">
                                Também aparece na aba Jurídico, marcado como vindo de Contratos.
                              </span>
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Ações: fixas no rodapé da janela para ficarem sempre à vista */}
              <div className="sticky bottom-0 z-20 -mx-6 -mb-6 flex items-center justify-end gap-3 rounded-b-xl border-t border-neutral-200 bg-white px-6 py-4">
                <button
                  type="button"
                  onClick={() => { setShowForm(false); resetForm(); voltarParaALista(idEditadoRef.current) }}
                  className="rounded-lg border border-neutral-200 hover:bg-neutral-100 px-5 py-2.5 text-sm font-medium transition-ui cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-liberty-deep px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition-ui hover:bg-[#005680] cursor-pointer disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-500 disabled:shadow-none adobe-dark:bg-liberty adobe-dark:text-neutral-950 adobe-dark:hover:bg-liberty-soft adobe-dark:disabled:bg-neutral-700 adobe-dark:disabled:text-neutral-400"
                >
                  {uploadProgress ? (progressoFotos || 'Enviando fotos...') : contratosUploadProgress ? 'Enviando contratos...' : loading ? 'Salvando...' : editingId ? 'Salvar alterações' : 'Cadastrar Veículo'}
                </button>
              </div>
      {loading && <LoadingBar className="h-0.5" />}
            </form>
          </div>
          </div>
        )}

        {/* Aviso para quem não tem permissão */}
        {!canEdit && (
          <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-xs mb-8">
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-5 text-amber-800">
              <p className="font-semibold mb-1">Acesso Restrito</p>
              <p className="text-sm">
                Apenas administradores (ou usuários com permissão de veículos liberada) podem cadastrar e gerenciar veículos.
              </p>
            </div>
          </div>
        )}

        {/* Lista de Veículos (oculta até os filtros salvos serem aplicados, evitando o "pisca") */}
        <div className={`space-y-4 ${filtrosCarregados ? '' : 'invisible'}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-neutral-400 uppercase tracking-wider">
              Estoque de Veículos ({veiculosFiltrados.length})
              <span className="ml-2 font-normal normal-case text-neutral-400">
                · {totalDisponiveis} no site
                {totalVendidos > 0 && ` · ${totalVendidos} vendido${totalVendidos === 1 ? '' : 's'}`}
              </span>
            </h3>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <Input
                placeholder="Buscar por nome, modelo, placa ou CPF..."
                value={filtroBusca}
                onChange={(e) => setFiltroBusca(e.target.value)}
                containerClassName="w-full sm:w-64"
              />
              <Select
                value={filtroCidade}
                onChange={(e) => setFiltroCidade(e.target.value)}
                containerClassName="w-full sm:w-44"
              >
                <option value="">Todas as cidades</option>
                {cidadesDisponiveis.map((cidade) => (
                  <option key={cidade} value={cidade}>
                    {cidade}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Ordenar veículos"
                value={ordem}
                onChange={(e) => setOrdem(e.target.value as typeof ordem)}
                containerClassName="w-full sm:w-64"
              >
                {OPCOES_ORDEM.map((o) => (
                  <option key={o.valor} value={o.valor}>{o.rotulo}</option>
                ))}
              </Select>
              <SeletorVisualizacao modo={modoVisualizacao} onChange={setModoVisualizacao} />
            </div>
          </div>

          <FiltrosAtivos
            filtros={[
              ...(filtroBusca.trim()
                ? [{ id: 'busca', label: `Busca: ${filtroBusca.trim()}`, onRemove: () => setFiltroBusca('') }]
                : []),
              ...(filtroCidade ? [{ id: 'cidade', label: `Cidade: ${filtroCidade}`, onRemove: () => setFiltroCidade('') }] : []),
            ]}
            onClear={() => {
              setFiltroBusca('')
              setFiltroCidade('')
            }}
            className="mb-3"
          />

          {veiculosFiltrados.length === 0 ? (
            <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-12 text-center">
              <div className="mx-auto mb-3 h-12 w-12 rounded-full bg-neutral-100 flex items-center justify-center">
                <IconCar size={24} stroke={1.5} className="text-neutral-400" />
              </div>
              <p className="text-sm font-medium text-neutral-500">
                {veiculos.length === 0
                  ? 'Nenhum veículo cadastrado ainda'
                  : 'Nenhum veículo encontrado com os filtros atuais'}
              </p>
              <p className="text-xs text-neutral-400 mt-1">
                {canEdit
                  ? 'Clique em "Novo Veículo" para começar ou ajuste a busca.'
                  : 'Aguarde um administrador cadastrar veículos.'}
              </p>
            </div>
          ) : modoVisualizacao === 'lista' ? (
            <div className="divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xs">
              {veiculosFiltrados.map((v) => {
                const estado = estoqueEstadoDe(v)
                const estadoCfg = {
                  disponivel: { label: 'Disponível', cls: 'bg-emerald-100 text-emerald-700' },
                  vendido: { label: 'Vendido', cls: 'bg-amber-100 text-amber-800' },
                  privado: { label: 'Privado', cls: 'bg-neutral-200 text-neutral-700' },
                }[estado]
                return (
                  <div key={v.id} data-veiculo-id={v.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setDetalhesId(v.id)}
                        aria-label={`Ver detalhes de ${v.marca} ${v.modelo}`}
                        className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-neutral-100 cursor-pointer"
                      >
                        {v.fotos?.length > 0 ? (
                          <Image src={v.fotos[0]} alt={`${v.marca} ${v.modelo}`} fill className="object-cover" sizes="80px" />
                        ) : (
                          <IconCar size={22} stroke={1.5} className="absolute inset-0 m-auto text-neutral-300" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h4 className="truncate text-sm font-bold text-neutral-900">
                            <button type="button" onClick={() => setDetalhesId(v.id)} className="cursor-pointer hover:underline">
                              {v.marca} {v.modelo}
                            </button>
                          </h4>
                          <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${estadoCfg.cls}`}>
                            {estadoCfg.label}
                          </span>
                          {v.terceiro && (
                            <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                              Terceiro
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-neutral-500">
                          {[
                            v.ano,
                            v.cor,
                            v.quilometragem != null ? formatKm(v.quilometragem) : null,
                            v.placa ? maskPlate(v.placa) : null,
                            v.localizacao || 'Jaú/SP',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                        <BancoAcessoriaLinha banco={v.banco} telefones={v.telefonesAcessoria} />
                        <UltimaQuitacaoLinha veiculoId={v.id} quitacao={ultimasQuitacoes[v.id]} />
<ResumoAbasLinha resumo={resumos[v.id]} seguro={seguros[v.id]} />
                        <TempoEstoqueLinha v={v} />
                        <ParcelasAtrasoLinha v={v} />
                        <QuitacaoEstimadaLinha valorParcela={v.valorParcela} parcelasRestantes={v.parcelasRestantes} descontoPercent={v.descontoPercent} />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <p className="text-base font-bold text-neutral-950 sm:w-32 sm:text-right">{formatCurrency(v.preco)}</p>
                      <div className="flex gap-2">
                        <Link
                          href={`/veiculos/${v.id}`}
                          target="_blank"
                          className="rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-semibold text-neutral-600 hover:bg-neutral-100"
                        >
                          Link
                        </Link>
                        {canEdit && (
                          <>
                            <button
                              onClick={() => handleEdit(v)}
                              className="rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                            >
                              Editar
                            </button>
                            <button
                              onClick={() => setDeleteId(v.id)}
                              className="rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer btn-danger-soft"
                            >
                              Remover
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {veiculosFiltrados.map((v) => (
                <div
                  key={v.id}
                  data-veiculo-id={v.id}
                  className="group flex h-full flex-col rounded-xl border border-neutral-200 bg-white shadow-xs overflow-hidden hover:shadow-lg hover:shadow-neutral-900/5 hover:-translate-y-1 hover:border-neutral-300 transition-[box-shadow,border-color,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform"
                >
                  {/* Thumbnail */}
                  <div className="relative aspect-video bg-neutral-100">
                    {v.fotos?.length > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setLightbox({ fotos: v.fotos, alt: `${v.marca} ${v.modelo}`, index: 0 })
                        }
                        aria-label={`Ampliar fotos de ${v.marca} ${v.modelo}`}
                        className="group/zoom absolute inset-0 cursor-zoom-in"
                      >
                        <Image
                          src={v.fotos[0]}
                          alt={`${v.marca} ${v.modelo}`}
                          fill
                          className="object-cover"
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors duration-300 group-hover/zoom:bg-black/20">
                          <span className="rounded-full bg-white/90 p-2 text-neutral-700 opacity-0 shadow-sm transition-opacity duration-300 group-hover/zoom:opacity-100">
                            <IconArrowsMaximize size={18} stroke={2} />
                          </span>
                        </div>
                      </button>
                    ) : (
                    <div className="flex h-full items-center justify-center">
                      <IconCar size={40} stroke={1.5} className="text-neutral-300" />
                    </div>
                    )}
                    {v.fotos?.length > 1 && (
                      <span className="absolute top-2 right-2 rounded-full bg-black/60 text-white text-[10px] font-bold px-2 py-0.5">
                        +{v.fotos.length - 1} fotos
                      </span>
                    )}
                    {(() => {
                      const estado = estoqueEstadoDe(v)
                      const cfg = {
                        disponivel: { label: 'Disponível', cls: 'bg-emerald-500/90 text-white border-emerald-600' },
                        vendido: { label: 'Vendido', cls: 'bg-amber-500/90 text-white border-amber-600' },
                        privado: { label: 'Privado', cls: 'bg-neutral-900/80 text-white border-neutral-700' },
                      }[estado]
                      return (
                        <span
                          className={`absolute top-2 left-2 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border shadow-sm backdrop-blur-sm ${cfg.cls}`}
                        >
                          {cfg.label}
                        </span>
                      )
                    })()}
                  </div>

                  {/* Info */}
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-base font-bold text-neutral-900 truncate">
                          <button type="button" onClick={() => setDetalhesId(v.id)} className="cursor-pointer hover:underline">
                            {v.marca} {v.modelo}
                          </button>
                        </h4>
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-neutral-500">
                          <span>{v.ano}</span>
                          {v.cor && (
                            <>
                              <span className="text-neutral-300">•</span>
                              <span>{v.cor}</span>
                            </>
                          )}
                          {v.quilometragem != null && (
                            <>
                              <span className="text-neutral-300">•</span>
                              <span>{formatKm(v.quilometragem)}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2 flex-wrap">
                      <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold text-neutral-600 uppercase tracking-wider">
                        {v.cambio}
                      </span>
                      <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold text-neutral-600 uppercase tracking-wider">
                        {v.combustivel}
                      </span>
                      <span className="rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                        {v.localizacao || 'Jaú/SP'}
                      </span>
                      {v.terceiro && (
                        <span className="rounded-full bg-amber-500 text-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                          Terceiro
                        </span>
                      )}
                    </div>

                    <div className="mt-2">
                      <BancoAcessoriaLinha banco={v.banco} telefones={v.telefonesAcessoria} />
                      <UltimaQuitacaoLinha veiculoId={v.id} quitacao={ultimasQuitacoes[v.id]} />
<ResumoAbasLinha resumo={resumos[v.id]} seguro={seguros[v.id]} />
                      <TempoEstoqueLinha v={v} />
                      <ParcelasAtrasoLinha v={v} />
                      <QuitacaoEstimadaLinha valorParcela={v.valorParcela} parcelasRestantes={v.parcelasRestantes} descontoPercent={v.descontoPercent} />
                    </div>

                    {v.terceiro && (
                      <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] leading-relaxed text-amber-900">
                        <p className="flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wider text-amber-700">
                          <IconAlertTriangle size={11} stroke={2.5} />
                          Veículo de terceiro — não é da Liberty
                        </p>
                        {v.terceiroInfo && (
                          <p className="mt-1 text-amber-800">
                            {v.terceiroInfo.nome}
                            {v.terceiroInfo.telefone ? ` · ${v.terceiroInfo.telefone}` : ''}
                            {v.terceiroInfo.email ? ` · ${v.terceiroInfo.email}` : ''}
                          </p>
                        )}
                        <Link
                          href="/dashboard/anuncios"
                          className="mt-1 inline-block font-bold underline hover:text-amber-950"
                        >
                          Ver anúncios
                        </Link>
                      </div>
                    )}

                      <div className="mt-auto flex flex-col gap-3 pt-3">
                        <p className="text-lg font-bold text-neutral-950">
                          {formatCurrency(v.preco)}
                        </p>

                        <div className="flex flex-wrap gap-2">
                          <Link
                            href={`/veiculos/${v.id}`}
                            target="_blank"
                            className="w-full text-center rounded-lg border border-neutral-200 hover:bg-neutral-100 text-neutral-600 px-3 py-2 text-xs font-semibold transition-[background-color,color,border-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer sm:w-auto"
                          >
                            Link
                          </Link>
                          {canEdit && (
                            <>
                              <button
                                onClick={() => handleEdit(v)}
                                className="w-full rounded-lg border border-neutral-200 hover:bg-neutral-100 text-neutral-600 px-3 py-2 text-xs font-semibold transition-[background-color,color,border-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer sm:w-auto"
                              >
                                Editar
                              </button>
                              <button
                                onClick={() => setDeleteId(v.id)}
                                className="w-full rounded-lg px-3 py-2 text-xs font-semibold duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer sm:w-auto btn-danger-soft"
                              >
                                Remover
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      {/* Venda: preço + lucro (venda − custo efetivo total) */}
      <Modal
        open={vendaModalOpen}
        onClose={() => {
          if (!vendaSaving) setVendaModalOpen(false)
        }}
        title="Marcar como vendido"
        description="Informe por quanto foi vendido e como lançar no Financeiro."
      >
        <div className="mt-4 space-y-4">
          <Input
            id="precoVendaFinal"
            label="Preço de venda (R$)"
            type="text"
            inputMode="decimal"
            value={precoVendaInput}
            onChange={(e) => setPrecoVendaInput(maskMoney(e.target.value))}
            placeholder="R$ 0,00"
            leftIcon={<IconCash size={14} />}
            autoFocus
          />
          <Input
            id="dataVendaModal"
            label="Data da venda"
            type="date"
            max={dataParaInput()}
            value={dataVenda}
            onChange={(e) => setDataVenda(e.target.value)}
          />

          <dl className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm space-y-1.5">
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-600">Custo efetivo total</dt>
              <dd className="font-medium text-neutral-900">{formatCurrency(custoEfetivoTotal)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-600">Lucro</dt>
              <dd
                className={
                  precoVendaNum > 0 && lucroVenda < 0
                    ? 'font-semibold text-rose-600'
                    : 'font-semibold text-emerald-700'
                }
              >
                {precoVendaNum > 0 ? formatCurrency(lucroVenda) : '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-600">Lucro (%)</dt>
              <dd
                className={
                  precoVendaNum > 0 && lucroVenda < 0
                    ? 'font-bold text-rose-600'
                    : 'font-bold text-emerald-700'
                }
              >
                {precoVendaNum > 0 && lucroVendaPercent !== null
                  ? `${lucroVendaPercent.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
                  : '—'}
              </dd>
            </div>
          </dl>
          {custoEfetivoTotal <= 0 && (
            <p className="text-xs text-amber-700">
              Este veículo não tem custo cadastrado, então o percentual de lucro não pode ser calculado.
            </p>
          )}

          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium text-neutral-800">
              O que lançar no Financeiro?
            </legend>
            {([
              { v: 'tudo', t: 'Valor todo, de uma vez', d: 'Lança o preço de venda como uma receita só.' },
              { v: 'parcelado', t: 'Uma parte, em vários meses', d: 'Você escolhe quanto entra e em quantos meses.' },
              { v: 'nenhum', t: 'Não lançar agora', d: 'Você adiciona o valor manualmente no Financeiro depois.' },
            ] as const).map((o) => (
              <label
                key={o.v}
                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm ${
                  destinoFin === o.v ? 'border-emerald-500 bg-emerald-50' : 'border-neutral-200'
                }`}
              >
                <input
                  type="radio"
                  name="destinoFin"
                  className="mt-1"
                  checked={destinoFin === o.v}
                  onChange={() => setDestinoFin(o.v)}
                />
                <span>
                  <span className="block font-medium text-neutral-900">{o.t}</span>
                  <span className="block text-xs text-neutral-600">{o.d}</span>
                </span>
              </label>
            ))}
          </fieldset>

          {destinoFin === 'parcelado' && (
            <div className="grid grid-cols-2 gap-3">
              <Input
                id="valorFin"
                label="Valor a lançar (R$)"
                type="text"
                inputMode="decimal"
                value={valorFinInput}
                onChange={(e) => setValorFinInput(maskMoney(e.target.value))}
                placeholder="Ex: R$ 30.000,00"
                leftIcon={<IconCash size={14} />}
              />
              <Input
                id="mesesFin"
                label="Em quantos meses"
                type="number"
                min={2}
                max={60}
                value={mesesFin}
                onChange={(e) => setMesesFin(e.target.value)}
                placeholder="Ex: 12"
              />
              {parseMoney(valorFinInput) > 0 && parseInt(mesesFin, 10) >= 2 && (
                <p className="col-span-2 text-xs text-neutral-600">
                  ≈ {formatCurrency(parseMoney(valorFinInput) / parseInt(mesesFin, 10))} por mês, a partir da
                  data da venda. Meses futuros ficam como pendentes.
                </p>
              )}
            </div>
          )}

          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <IconAlertTriangle size={16} className="mt-0.5 shrink-0" />
            <p>
              O lucro é calculado sobre o preço de venda, independente do que for lançado. Se voltar o
              veículo para Disponível ou Privado, os lançamentos desta venda são removidos.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setVendaModalOpen(false)}
              disabled={vendaSaving}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="liberty"
              onClick={confirmarVenda}
              loading={vendaSaving}
              disabled={!(precoVendaNum > 0) || !dataVenda}
            >
              Confirmar venda
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirmação de remoção de foto (mobile: X sempre visível) */}
      <ConfirmDialog
        open={photoToRemove !== null}
        onClose={() => setPhotoToRemove(null)}
        onConfirm={confirmRemovePhoto}
        title="Remover esta foto?"
        description="A foto sai da galeria deste veículo quando você salvar as alterações."
        confirmLabel="Remover"
        cancelLabel="Cancelar"
        tone="danger"
      />

      {/* Detalhes do veículo */}
      {(() => {
        const v = veiculos.find((x) => x.id === detalhesId)
        if (!v) return null
        return (
          <VeiculoDetalhesModal
            veiculo={v}
            resumo={resumos[v.id]}
            seguro={seguros[v.id]}
            quitacao={ultimasQuitacoes[v.id]}
            canEdit={canEdit}
            onEditar={() => handleEdit(v)}
            onVerFotos={() => {
              setDetalhesId(null)
              setLightbox({ fotos: v.fotos, alt: `${v.marca} ${v.modelo}`, index: 0 })
            }}
            onClose={() => setDetalhesId(null)}
          />
        )
      })()}

      {/* Confirmação de exclusão, com o impacto explicado */}
      {(() => {
        const v = veiculos.find((x) => x.id === deleteId)
        return (
          <ConfirmDialog
            open={deleteId != null}
            onClose={() => !(deleteLoading || deletePending) && setDeleteId(null)}
            onConfirm={() => startDeleteTransition(async () => { await handleDelete() })}
            title={v ? `Remover ${v.marca} ${v.modelo}?` : 'Remover veículo?'}
            description={
              <div className="space-y-2">
                <p>Esta ação não pode ser desfeita.</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>
                    As fotos{v?.fotos?.length ? ` (${v.fotos.length})` : ''} e os contratos anexados são apagados.
                  </li>
                  <li>O veículo some do site e do estoque.</li>
                  <li>
                    O histórico de quitações, manutenções, propostas e cobranças continua, mas sem o vínculo com este
                    veículo.
                  </li>
                </ul>
                <p className="text-xs text-neutral-500">Para só tirar do site, use o estado Privado no cadastro.</p>
              </div>
            }
            confirmLabel="Sim, remover"
            tone="danger"
            loading={deleteLoading || deletePending}
          />
        )
      })()}

      {/* Zoom nas fotos do estoque */}
      {lightbox && (
        <PhotoLightbox
          fotos={lightbox.fotos}
          alt={lightbox.alt}
          initialIndex={lightbox.index}
          onClose={() => setLightbox(null)}
        />
      )}

    </div>
  )
}