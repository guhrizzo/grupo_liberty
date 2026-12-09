'use client'

import { useEffect, useRef, useState } from 'react'
import { IconArrowLeft, IconBolt, IconCalendar, IconCheck, IconCopy, IconCreditCard, IconExternalLink, IconFileInvoice, IconLock, IconQrcode, IconShieldCheck, IconShieldLock, IconUser, IconX } from '@tabler/icons-react'
import Image from 'next/image'
import SelectCliente from '@/app/area-do-cliente/SelectCliente'
import { formatCurrency } from '@/utils/format'
import { metodosDaModalidade, rotuloMetodo, type EnderecoBoleto, type MetodoCheckout, type PagamentoCheckout, type ResultadoCheckout } from '@/utils/pos-venda/checkout-modelo'
import type { Modalidade } from '@/utils/pos-venda/pacotes'

/** Pedaço da API do MercadoPago.js v2 usado aqui (campos seguros: os dados do cartão nunca passam pelo nosso servidor). */
interface CampoMP { mount: (id: string) => CampoMP; unmount: () => void; on: (evento: string, fn: (dados: { bin?: string }) => void) => void }
interface MercadoPagoJS {
  fields: {
    create: (tipo: string, opcoes: Record<string, unknown>) => CampoMP
    createCardToken: (dados: Record<string, string>) => Promise<{ id: string }>
  }
  getPaymentMethods: (dados: { bin: string }) => Promise<{ results: { id: string; payment_type_id: string; issuer?: { id: string | number } }[] }>
  getInstallments: (dados: { amount: string; bin: string; paymentTypeId: string }) => Promise<{ issuer?: { id: string | number }; payer_costs: { installments: number; recommended_message: string }[] }[]>
}
declare global { interface Window { MercadoPago?: new (chave: string, opcoes: { locale: string }) => MercadoPagoJS } }

const SDK = 'https://sdk.mercadopago.com/js/v2'
let promessaSDK: Promise<void> | undefined
const carregarSDK = () => promessaSDK ??= new Promise<void>((resolve, reject) => {
  if (window.MercadoPago) return resolve()
  const script = document.createElement('script')
  script.src = SDK
  script.async = true
  script.onload = () => resolve()
  script.onerror = () => { promessaSDK = undefined; reject(new Error('sdk')) }
  document.head.appendChild(script)
})

/** Bandeiras de cartão ativas na conta do Mercado Pago (conferido em /v1/payment_methods); logos fornecidos por ele. */
const BANDEIRAS = [
  { id: 'visa', nome: 'Visa', arquivo: 'visa.png' },
  { id: 'master', nome: 'Mastercard', arquivo: 'mastercard.png' },
  { id: 'elo', nome: 'Elo', arquivo: 'elo.png' },
  { id: 'amex', nome: 'American Express', arquivo: 'amex.svg' },
] as const
const IconeBase = IconShieldCheck
/** Ícone do Pix: "Pix" de Tienda Nube (nimbus-icons), licença MIT: https://github.com/TiendaNube/nimbus-icons. Herda a cor do texto. */
function IconePix({ size = 24, ...resto }: { size?: number; 'aria-hidden'?: boolean }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" width={size} height={size} viewBox="0 0 16 16" focusable="false" {...resto}>
      <path d="M11.917 11.71a2.046 2.046 0 0 1-1.454-.602l-2.1-2.1a.4.4 0 0 0-.551 0l-2.108 2.108a2.044 2.044 0 0 1-1.454.602h-.414l2.66 2.66c.83.83 2.177.83 3.007 0l2.667-2.668h-.253zM4.25 4.282c.55 0 1.066.214 1.454.602l2.108 2.108a.39.39 0 0 0 .552 0l2.1-2.1a2.044 2.044 0 0 1 1.453-.602h.253L9.503 1.623a2.127 2.127 0 0 0-3.007 0l-2.66 2.66h.414z" />
      <path d="m14.377 6.496-1.612-1.612a.307.307 0 0 1-.114.023h-.733c-.379 0-.75.154-1.017.422l-2.1 2.1a1.005 1.005 0 0 1-1.425 0L5.268 5.32a1.448 1.448 0 0 0-1.018-.422h-.9a.306.306 0 0 1-.109-.021L1.623 6.496c-.83.83-.83 2.177 0 3.008l1.618 1.618a.305.305 0 0 1 .108-.022h.901c.38 0 .75-.153 1.018-.421L7.375 8.57a1.034 1.034 0 0 1 1.426 0l2.1 2.1c.267.268.638.421 1.017.421h.733c.04 0 .079.01.114.024l1.612-1.612c.83-.83.83-2.178 0-3.008z" />
    </svg>
  )
}
const icones = { pix: IconePix, cartao: IconCreditCard, boleto: IconFileInvoice } as const
const campo = 'min-h-12 w-full rounded-lg border border-[var(--portal-borda)] bg-[var(--portal-fundo)] px-3.5 py-2.5 text-sm text-[var(--portal-texto)] placeholder:text-[var(--portal-placeholder)] focus-visible:border-[var(--portal-foco)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--portal-foco)]'
const caixa = 'relative flex h-12 items-center gap-2.5 rounded-xl border border-[var(--portal-borda)] bg-[var(--portal-fundo)] px-3.5 focus-within:border-[var(--portal-foco)] focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-[var(--portal-foco)]'
const rotuloCaixa = 'mb-1.5 block text-sm font-medium text-[var(--portal-rotulo)]'
const entradaCaixa = 'block h-full w-full bg-transparent text-[15px] font-medium text-[var(--portal-texto)] placeholder:font-normal placeholder:text-[var(--portal-placeholder)] focus:outline-none'
const campoSeguro = 'relative z-10 h-full w-full [&_iframe]:!h-full'
const rotulo = 'mb-1.5 block text-sm font-medium text-[var(--portal-rotulo)]'
const botao = 'inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-link)] disabled:cursor-not-allowed disabled:opacity-55'
const primario = `${botao} bg-[var(--portal-acao)] text-[var(--portal-acao-texto)] hover:bg-[var(--portal-acao-hover)]`
const secundario = `${botao} border border-[var(--portal-borda)] hover:bg-[var(--portal-selecao)]`

const mascaraCep = (v: string) => v.replace(/\D/g, '').slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2')

type Fase = 'formulario' | 'pix' | 'boleto' | 'analise' | 'aprovado'

export default function CheckoutPacote({ nome, veiculo, destaques = [], Icone: IconePacote, valor, modalidade, chavePublica, documento, onPagar, onConferir, onVoltar, onFechar, onConcluir }: {
  nome: string
  veiculo?: string
  destaques?: readonly string[]
  Icone?: React.ComponentType<{ size?: number; 'aria-hidden'?: boolean }>
  valor: number
  modalidade: Modalidade
  chavePublica: string
  documento: string
  onPagar: (pagamento: PagamentoCheckout) => Promise<ResultadoCheckout>
  onConferir: (contratoId: string) => Promise<{ ativo: boolean; cancelado: boolean }>
  onVoltar: () => void
  onFechar: () => void
  onConcluir: () => void
}) {
  const metodos = metodosDaModalidade(modalidade)
  const [metodo, setMetodo] = useState<MetodoCheckout>(metodos[0])
  const [fase, setFase] = useState<Fase>('formulario')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [resultado, setResultado] = useState<ResultadoCheckout>()
  const [copiado, setCopiado] = useState(false)

  const [nomeCartao, setNomeCartao] = useState('')
  const [sdk, setSdk] = useState<'carregando' | 'pronto' | 'erro'>('carregando')
  const [parcelas, setParcelas] = useState('1')
  // O placeholder dos campos seguros é desenhado aqui (o iframe do Mercado Pago pode não carregar, por bloqueador de anúncios, por exemplo).
  const [campos_, setCampos_] = useState<Record<string, { foco: boolean; mexeu: boolean }>>({})
  const marcar = (campo: string, parte: 'foco' | 'mexeu', valor: boolean) =>
    setCampos_((atual) => ({ ...atual, [campo]: { ...(atual[campo] ?? { foco: false, mexeu: false }), [parte]: valor } }))
  const vazio = (campo: string) => !campos_[campo]?.foco && !campos_[campo]?.mexeu
  const [bandeiraDetectada, setBandeiraDetectada] = useState<string>()
  const [opcoesParcelas, setOpcoesParcelas] = useState<{ value: string; label: string }[]>([{ value: '1', label: `1x de ${formatCurrency(valor / 100)}` }])
  const mp = useRef<MercadoPagoJS>(null)
  const campos = useRef<CampoMP[]>([])
  const cartao = useRef<{ bandeira?: string; emissor?: string; bin?: string }>({})
  const [endereco, setEndereco] = useState<EnderecoBoleto>({ cep: '', rua: '', numero: '', bairro: '', cidade: '', uf: '' })

  // Campos seguros do cartão: ficam em iframes do Mercado Pago, estilizados com as cores do tema do portal.
  useEffect(() => {
    if (metodo !== 'cartao' || fase !== 'formulario') return
    let ativo = true
    carregarSDK().then(() => {
      if (!ativo || !window.MercadoPago) return
      mp.current ??= new window.MercadoPago(chavePublica, { locale: 'pt-BR' })
      const css = getComputedStyle(document.getElementById('mp-numero') ?? document.body)
      const estilo = { color: css.getPropertyValue('--portal-texto').trim() || '#111', placeholderColor: css.getPropertyValue('--portal-placeholder').trim() || '#777', fontSize: '15px' }
      const ligar = (campo: string, tipo: string) => {
        const f = mp.current!.fields.create(tipo, { style: estilo }).mount(`mp-${campo}`)
        f.on('focus', () => marcar(campo, 'foco', true))
        f.on('blur', () => marcar(campo, 'foco', false))
        f.on('change', () => marcar(campo, 'mexeu', true))
        return f
      }
      const numero = ligar('numero', 'cardNumber')
      campos.current = [numero, ligar('validade', 'expirationDate'), ligar('cvv', 'securityCode')]
      numero.on('binChange', async ({ bin }) => {
        if (!bin || bin === cartao.current.bin || !mp.current) { if (!bin) { cartao.current = {}; setBandeiraDetectada(undefined) } return }
        cartao.current = { bin }
        try {
          const { results } = await mp.current.getPaymentMethods({ bin })
          const cartaoCredito = results.find((r) => r.payment_type_id === 'credit_card') ?? results[0]
          if (!cartaoCredito) return
          cartao.current = { bin, bandeira: cartaoCredito.id, emissor: cartaoCredito.issuer ? String(cartaoCredito.issuer.id) : undefined }
          setBandeiraDetectada(cartaoCredito.id)
          if (modalidade === 'avista') {
            const [info] = await mp.current.getInstallments({ amount: String(valor / 100), bin, paymentTypeId: 'credit_card' })
            if (info?.issuer && !cartao.current.emissor) cartao.current.emissor = String(info.issuer.id)
            const opcoes = (info?.payer_costs ?? []).slice(0, 12).map((c) => ({ value: String(c.installments), label: c.recommended_message }))
            if (opcoes.length) { setOpcoesParcelas(opcoes); setParcelas('1') }
          }
        } catch {
          // Sem a bandeira detectada o envio pede para conferir o número do cartão.
        }
      })
      setSdk('pronto')
    }).catch(() => ativo && setSdk('erro'))
    return () => {
      ativo = false
      campos.current.forEach((c) => { try { c.unmount() } catch { /* já removido */ } })
      campos.current = []
      cartao.current = {}
      setBandeiraDetectada(undefined)
      setCampos_({})
    }
  }, [metodo, fase, chavePublica, modalidade, valor])

  // Pix e boleto: confere o pagamento até ser aprovado.
  useEffect(() => {
    const id = resultado?.contratoId
    if (!id || !['pix', 'boleto', 'analise'].includes(fase)) return
    let ativo = true
    const tempo = setInterval(async () => {
      const situacao = await onConferir(id).catch(() => null)
      if (!ativo || !situacao) return
      if (situacao.ativo) setFase('aprovado')
      else if (situacao.cancelado) { setFase('formulario'); setErro('Este pagamento foi cancelado. Você pode tentar de novo.') }
    }, fase === 'boleto' ? 15_000 : 4_000)
    return () => { ativo = false; clearInterval(tempo) }
  }, [fase, resultado?.contratoId, onConferir])

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch {
      setErro('Não foi possível copiar. Selecione o código e copie manualmente.')
    }
  }

  async function pagar(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      let pagamento: PagamentoCheckout
      if (metodo === 'pix') pagamento = { metodo: 'pix' }
      else if (metodo === 'boleto') pagamento = { metodo: 'boleto', endereco }
      else {
        if (!mp.current || sdk !== 'pronto') throw new Error('Os campos do cartão ainda estão carregando.')
        if (!nomeCartao.trim()) throw new Error('Informe o nome como está no cartão.')
        if (!cartao.current.bandeira) throw new Error('Confira o número do cartão.')
        const token = await mp.current.fields.createCardToken({
          cardholderName: nomeCartao.trim(), identificationType: documento.length > 11 ? 'CNPJ' : 'CPF', identificationNumber: documento,
        }).catch(() => { throw new Error('Confira os dados do cartão (número, validade e código).') })
        pagamento = { metodo: 'cartao', token: token.id, bandeira: cartao.current.bandeira, emissor: cartao.current.emissor, parcelas: modalidade === 'avista' ? Number(parcelas) : 1 }
      }
      const r = await onPagar(pagamento)
      if (r.erro) { setErro(r.erro); return }
      setResultado(r)
      setFase(r.aprovado ? 'aprovado' : r.pix ? 'pix' : r.boleto ? 'boleto' : 'analise')
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível concluir o pagamento. Tente novamente.')
    } finally {
      setEnviando(false)
    }
  }

  const IconeResumo = IconePacote ?? IconeBase
  const detalhe: Record<MetodoCheckout, { titulo: string; sub: string; selo?: string }> = {
    pix: { titulo: 'Pix', sub: 'Aprovação na hora, pelo app do banco', selo: 'Mais rápido' },
    cartao: { titulo: 'Cartão de crédito', sub: modalidade === 'avista' ? 'Visa, Mastercard, Elo e Amex, em até 12x' : 'Cobrança mensal automática' },
    boleto: { titulo: 'Boleto bancário', sub: 'Aprovado em até 2 dias úteis' },
  }
  const tituloDireita = fase === 'aprovado' ? 'Tudo certo!' : fase === 'pix' ? 'Pague com Pix' : fase === 'boleto' ? 'Boleto gerado' : fase === 'analise' ? 'Pagamento em análise' : `Pagar com ${metodo === 'cartao' ? 'cartão' : metodo === 'pix' ? 'Pix' : 'boleto'}`
  const emFormulario = fase === 'formulario'

  const painelEsquerdo = (
    <section aria-label="Resumo do pedido" className="flex flex-col gap-6 border-b border-[var(--portal-divisor)] bg-[var(--portal-fundo)] p-6 md:border-b-0 md:border-r md:p-8">
      <header className="flex items-start gap-3.5">
        <button type="button" onClick={onVoltar} disabled={enviando || !emFormulario} aria-label="Voltar"
          className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-[var(--portal-divisor)] hover:bg-[var(--portal-selecao)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-link)] disabled:cursor-not-allowed disabled:opacity-40">
          <IconArrowLeft size={18} aria-hidden />
        </button>
        <div>
          <h3 id="contrato-titulo" className="text-2xl font-semibold tracking-tight">Pagamento</h3>
          <p className="text-xs text-[var(--portal-secundario)]">Etapa 2 de 2 · Forma de pagamento</p>
        </div>
      </header>

      <div className="space-y-3">
        <p className="text-sm font-semibold">Resumo do pedido</p>
        <div className="rounded-2xl border border-[var(--portal-divisor)] bg-[var(--portal-campo)] p-4">
          <div className="flex items-center gap-4">
            <span className="grid size-16 shrink-0 place-items-center rounded-xl bg-[linear-gradient(145deg,color-mix(in_srgb,var(--portal-link)_30%,transparent),color-mix(in_srgb,var(--portal-link)_8%,transparent))] text-[var(--portal-link)]"><IconeResumo size={30} aria-hidden /></span>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold">{nome}</p>
              {veiculo && <p className="truncate text-sm text-[var(--portal-secundario)]">{veiculo}</p>}
              <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-[var(--portal-link)]"><IconBolt size={13} aria-hidden /> Ativado assim que o pagamento for confirmado</p>
            </div>
          </div>
          {destaques.length > 0 && (
            <ul className="mt-4 space-y-2 border-t border-[var(--portal-divisor)] pt-4 text-sm">
              {destaques.map((d) => <li key={d} className="flex gap-2.5"><IconCheck size={16} aria-hidden className="mt-0.5 shrink-0 text-[var(--portal-link)]" />{d}</li>)}
            </ul>
          )}
          <dl className="mt-4 space-y-1.5 border-t border-[var(--portal-divisor)] pt-4 text-sm text-[var(--portal-secundario)]">
            <div className="flex justify-between"><dt>Pacote</dt><dd>{formatCurrency(valor / 100)}</dd></div>
            <div className="flex justify-between"><dt>Cobrança</dt><dd>{modalidade === 'avista' ? 'Pagamento único' : 'Mensal, cancele quando quiser'}</dd></div>
          </dl>
          <div className="mt-3 flex items-end justify-between border-t border-[var(--portal-divisor)] pt-4">
            <span className="text-sm font-semibold">Total{modalidade === 'mensal' ? ' por mês' : ''}</span>
            <span className="text-3xl font-bold tracking-tight">{formatCurrency(valor / 100)}</span>
          </div>
        </div>
      </div>

      {emFormulario && (
        <fieldset className="space-y-2.5">
          <legend className="mb-2.5 text-sm font-semibold">Forma de pagamento</legend>
          {metodos.map((m) => {
            const Icone = icones[m]
            return (
              <label key={m} className="group flex min-h-16 cursor-pointer items-center gap-3.5 rounded-xl border border-[var(--portal-divisor)] bg-[var(--portal-campo)] px-4 py-3 transition-colors hover:border-[var(--portal-borda)] has-[:checked]:border-[var(--portal-acao)] has-[:checked]:bg-[var(--portal-acao)] has-[:checked]:text-[var(--portal-acao-texto)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--portal-foco)] motion-reduce:transition-none">
                <input type="radio" name="metodo" value={m} checked={metodo === m} onChange={() => { setMetodo(m); setErro('') }} className="sr-only" form="form-checkout" />
                <Icone size={24} aria-hidden className="shrink-0 text-[var(--portal-link)] group-has-[:checked]:text-[var(--portal-acao-texto)]" />
                <span className="min-w-0 grow">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">{detalhe[m].titulo}
                    {detalhe[m].selo && <span className="rounded-full bg-[color-mix(in_srgb,var(--portal-link)_18%,transparent)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--portal-link)] group-has-[:checked]:bg-white/20 group-has-[:checked]:text-[var(--portal-acao-texto)]">{detalhe[m].selo}</span>}
                  </span>
                  <span className="block text-xs text-[var(--portal-secundario)] group-has-[:checked]:text-[var(--portal-acao-texto)] group-has-[:checked]:opacity-80">{detalhe[m].sub}</span>
                </span>
                <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full border-2 border-[var(--portal-borda)] group-has-[:checked]:border-[var(--portal-acao-texto)] group-has-[:checked]:bg-[var(--portal-acao-texto)] group-has-[:checked]:text-[var(--portal-acao)] [&>svg]:scale-0 group-has-[:checked]:[&>svg]:scale-100"><IconCheck size={14} stroke={3} /></span>
              </label>
            )
          })}
        </fieldset>
      )}

      <p className="mt-auto flex items-center gap-2 text-xs text-[var(--portal-secundario)]"><IconLock size={15} aria-hidden /> Seu pagamento é seguro e criptografado</p>
    </section>
  )

  const aviso = (
    <div className="flex items-center gap-3 rounded-2xl bg-[linear-gradient(120deg,color-mix(in_srgb,var(--portal-link)_14%,transparent),transparent)] p-4 text-sm">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--portal-link)_18%,transparent)] text-[var(--portal-link)]"><IconShieldLock size={20} aria-hidden /></span>
      <p className="text-[var(--portal-secundario)]"><strong className="text-[var(--portal-texto)]">Pagamento protegido pelo Mercado Pago.</strong> {metodo === 'cartao' && emFormulario ? 'Os dados do cartão são digitados em campos seguros e não passam pelos nossos servidores.' : 'A Liberty não guarda dados de pagamento.'}</p>
    </div>
  )

  const moldura = (conteudo: React.ReactNode) => (
    <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {painelEsquerdo}
      <section aria-label="Pagamento" className="flex min-w-0 flex-col gap-5 p-6 md:p-8">
        <header className="flex items-start justify-between gap-3">
          <h3 className="text-2xl font-semibold tracking-tight">{tituloDireita}</h3>
          <button type="button" onClick={onFechar} aria-label="Fechar"
            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-[var(--portal-divisor)] hover:bg-[var(--portal-selecao)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-link)]">
            <IconX size={18} aria-hidden />
          </button>
        </header>
        {conteudo}
        {aviso}
      </section>
    </div>
  )

  if (fase === 'aprovado') return moldura(
    <div className="flex h-full flex-col items-center justify-center space-y-5 py-8 text-center" role="status">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-[color-mix(in_srgb,var(--portal-link)_15%,transparent)] text-[var(--portal-link)]"><IconCheck size={28} aria-hidden /></span>
      <div>
        <h3 className="text-lg font-semibold">Pagamento confirmado</h3>
        <p className="mt-1 text-sm text-[var(--portal-secundario)]">O {nome} já está ativo para o seu veículo.</p>
      </div>
      <button type="button" className={primario} onClick={onConcluir}>Ver meus serviços</button>
    </div>
  )

  if (fase === 'pix' && resultado?.pix) return moldura(
    <div className="space-y-4">
            <p className="text-sm text-[var(--portal-secundario)]">Abra o app do seu banco, escolha pagar com Pix e leia o QR Code ou use o código copia e cola.</p>
      {/* QR Code vem como imagem base64 do Mercado Pago */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`data:image/png;base64,${resultado.pix.imagem}`} alt="QR Code do Pix" width={208} height={208} className="mx-auto size-52 rounded-xl bg-white p-2" />
      <div>
        <label htmlFor="pix-codigo" className={rotulo}>Pix copia e cola</label>
        <input id="pix-codigo" readOnly value={resultado.pix.codigo} onFocus={(e) => e.currentTarget.select()} className={`${campo} font-mono text-xs`} />
      </div>
      <button type="button" className={primario} onClick={() => copiar(resultado.pix!.codigo)}>
        {copiado ? <><IconCheck size={18} aria-hidden /> Código copiado</> : <><IconCopy size={18} aria-hidden /> Copiar código Pix</>}
      </button>
      <p role="status" className="text-center text-xs text-[var(--portal-secundario)]">Aguardando o pagamento… esta tela confirma sozinha assim que o Pix cair.</p>
      {erro && <p role="alert" className="text-sm text-[var(--portal-erro)]">{erro}</p>}
    </div>
  )

  if (fase === 'boleto' && resultado?.boleto) return moldura(
    <div className="space-y-4">
            <p className="text-sm text-[var(--portal-secundario)]">Boleto gerado. O serviço é ativado assim que o banco confirmar o pagamento, em geral em até 2 dias úteis.</p>
      {resultado.boleto.codigo && (
        <div>
          <label htmlFor="boleto-codigo" className={rotulo}>Código de barras</label>
          <input id="boleto-codigo" readOnly value={resultado.boleto.codigo} onFocus={(e) => e.currentTarget.select()} className={`${campo} font-mono text-xs`} />
        </div>
      )}
      {resultado.boleto.codigo && (
        <button type="button" className={secundario} onClick={() => copiar(resultado.boleto!.codigo)}>
          {copiado ? <><IconCheck size={18} aria-hidden /> Código copiado</> : <><IconCopy size={18} aria-hidden /> Copiar código</>}
        </button>
      )}
      <a href={resultado.boleto.url} target="_blank" rel="noopener noreferrer" className={primario}>Abrir boleto <IconExternalLink size={18} aria-hidden /></a>
      <button type="button" className={secundario} onClick={onConcluir}>Fechar</button>
      {erro && <p role="alert" className="text-sm text-[var(--portal-erro)]">{erro}</p>}
    </div>
  )

  if (fase === 'analise') return moldura(
    <div className="space-y-4 py-8 text-center" role="status">
            <p className="text-sm text-[var(--portal-secundario)]">Seu pagamento está em análise. O serviço é ativado assim que for aprovado; você pode fechar esta tela.</p>
      <button type="button" className={secundario} onClick={onConcluir}>Fechar</button>
    </div>
  )

  return moldura(
    <form id="form-checkout" method="post" className="flex flex-1 flex-col gap-5" onSubmit={pagar} noValidate>
      {metodo === 'pix' && (
        <div className="flex flex-1 flex-col gap-5 text-sm text-[var(--portal-secundario)]">
          <p>Você recebe um QR Code e um código copia e cola para pagar no app do seu banco, a qualquer hora.</p>
          <ol className="space-y-2">
            {['Clique em Gerar Pix', 'Abra o app do banco e escolha pagar com Pix', 'Leia o QR Code ou cole o código'].map((t, n) => (
              <li key={t} className="flex items-center gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--portal-link)_16%,transparent)] text-xs font-bold text-[var(--portal-link)]">{n + 1}</span>{t}</li>
            ))}
          </ol>
          <div className="grid min-h-44 flex-1 place-items-center rounded-2xl border-2 border-dashed border-[var(--portal-divisor)] bg-[var(--portal-fundo)] p-6 text-center">
            <div className="space-y-2">
              <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-[color-mix(in_srgb,var(--portal-link)_12%,transparent)] text-[var(--portal-link)]"><IconQrcode size={34} aria-hidden /></span>
              <p className="font-semibold text-[var(--portal-texto)]">Seu QR Code aparece aqui</p>
              <p className="text-xs">Depois de clicar em Gerar Pix, você paga {formatCurrency(valor / 100)} na hora.</p>
            </div>
          </div>
        </div>
      )}

      {metodo === 'cartao' && (
        <div className="space-y-4">
          <p className="text-sm text-[var(--portal-secundario)]">{modalidade === 'avista' ? 'Informe os dados do cartão para concluir o pagamento.' : 'Informe os dados do cartão. A cobrança mensal começa agora e se repete todo mês.'}</p>
          <ul className="flex flex-wrap gap-2" aria-label="Bandeiras aceitas">
            {BANDEIRAS.map(({ id, nome: bandeira, arquivo }) => (
              <li key={id} style={{ backgroundColor: '#fff' }} className={`grid h-10 w-16 place-items-center rounded-lg border px-2 transition-opacity motion-reduce:transition-none ${bandeiraDetectada && bandeiraDetectada !== id ? 'opacity-30' : ''} ${bandeiraDetectada === id ? 'border-[var(--portal-link)]' : 'border-[var(--portal-divisor)]'}`}>
                <Image src={`/bandeiras/${arquivo}`} alt={bandeira} width={48} height={32} className="h-6 w-auto max-w-full object-contain" />
              </li>
            ))}
          </ul>
          <p className="text-sm font-semibold">Informações do cartão</p>
          <div className="space-y-4">
            <div>
              <label htmlFor="mp-numero" className={rotuloCaixa}>Número do cartão</label>
              <div className={caixa}>
                <IconCreditCard size={18} aria-hidden className="shrink-0 text-[var(--portal-icone)]" />
                <div className="relative h-full min-w-0 grow">
                  {vazio('numero') && <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center text-[15px] text-[var(--portal-placeholder)]">0000 0000 0000 0000</span>}
                  <div id="mp-numero" className={campoSeguro} />
                </div>
                {bandeiraDetectada && BANDEIRAS.find((b) => b.id === bandeiraDetectada) && (
                  <Image src={`/bandeiras/${BANDEIRAS.find((b) => b.id === bandeiraDetectada)!.arquivo}`} alt="" width={40} height={28} className="h-6 w-auto shrink-0 rounded bg-white px-1" />
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="mp-validade" className={rotuloCaixa}>Validade</label>
                <div className={caixa}>
                  <IconCalendar size={18} aria-hidden className="shrink-0 text-[var(--portal-icone)]" />
                  <div className="relative h-full min-w-0 grow">
                    {vazio('validade') && <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center text-[15px] text-[var(--portal-placeholder)]">MM/AA</span>}
                    <div id="mp-validade" className={campoSeguro} />
                  </div>
                </div>
              </div>
              <div>
                <label htmlFor="mp-cvv" className={rotuloCaixa}>Código de segurança</label>
                <div className={caixa}>
                  <IconLock size={18} aria-hidden className="shrink-0 text-[var(--portal-icone)]" />
                  <div className="relative h-full min-w-0 grow">
                    {vazio('cvv') && <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center text-[15px] text-[var(--portal-placeholder)]">CVV (3 ou 4 dígitos)</span>}
                    <div id="mp-cvv" className={campoSeguro} />
                  </div>
                </div>
              </div>
            </div>
            <div>
              <label htmlFor="mp-nome" className={rotuloCaixa}>Nome impresso no cartão</label>
              <div className={caixa}>
                <IconUser size={18} aria-hidden className="shrink-0 text-[var(--portal-icone)]" />
                <input id="mp-nome" name="nomeCartao" autoComplete="cc-name" value={nomeCartao} onChange={(e) => setNomeCartao(e.target.value)} placeholder="Ex.: MARIA S SILVA" maxLength={60} className={`${entradaCaixa} uppercase`} />
              </div>
            </div>
          </div>
          {modalidade === 'avista' && (
            <SelectCliente label="Parcelas" value={parcelas} onChange={(e) => setParcelas(e.target.value)} options={opcoesParcelas} />
          )}
          {sdk === 'carregando' && <p role="status" className="text-xs text-[var(--portal-secundario)]">Carregando o ambiente seguro de pagamento…</p>}
          {sdk === 'erro' && <p role="alert" className="text-sm text-[var(--portal-erro)]">Não foi possível carregar o pagamento com cartão. Verifique a conexão ou use outra forma de pagamento.</p>}
        </div>
      )}

      {metodo === 'boleto' && (
        <div className="space-y-3">
          <p className="text-sm text-[var(--portal-secundario)]">O boleto exige o endereço do pagador.</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bol-cep" className={rotulo}>CEP</label>
              <input id="bol-cep" inputMode="numeric" autoComplete="postal-code" value={endereco.cep} onChange={(e) => setEndereco({ ...endereco, cep: mascaraCep(e.target.value) })} placeholder="Ex.: 17500-000" className={campo} />
            </div>
            <div>
              <label htmlFor="bol-numero" className={rotulo}>Número</label>
              <input id="bol-numero" value={endereco.numero} onChange={(e) => setEndereco({ ...endereco, numero: e.target.value })} placeholder="Ex.: 120" maxLength={10} className={campo} />
            </div>
          </div>
          <div>
            <label htmlFor="bol-rua" className={rotulo}>Rua</label>
            <input id="bol-rua" autoComplete="address-line1" value={endereco.rua} onChange={(e) => setEndereco({ ...endereco, rua: e.target.value })} placeholder="Ex.: Rua das Flores" maxLength={80} className={campo} />
          </div>
          <div>
            <label htmlFor="bol-bairro" className={rotulo}>Bairro</label>
            <input id="bol-bairro" value={endereco.bairro} onChange={(e) => setEndereco({ ...endereco, bairro: e.target.value })} placeholder="Ex.: Centro" maxLength={60} className={campo} />
          </div>
          <div className="grid grid-cols-[1fr_5rem] gap-3">
            <div>
              <label htmlFor="bol-cidade" className={rotulo}>Cidade</label>
              <input id="bol-cidade" autoComplete="address-level2" value={endereco.cidade} onChange={(e) => setEndereco({ ...endereco, cidade: e.target.value })} placeholder="Ex.: Marília" maxLength={60} className={campo} />
            </div>
            <div>
              <label htmlFor="bol-uf" className={rotulo}>UF</label>
              <input id="bol-uf" autoComplete="address-level1" value={endereco.uf} onChange={(e) => setEndereco({ ...endereco, uf: e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase() })} placeholder="SP" maxLength={2} className={`${campo} uppercase`} />
            </div>
          </div>
        </div>
      )}


      {metodo !== 'pix' && (
        <div className="flex flex-1 items-center gap-3.5 rounded-2xl border border-dashed border-[var(--portal-divisor)] bg-[var(--portal-fundo)] p-5 text-sm text-[var(--portal-secundario)]">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--portal-link)_12%,transparent)] text-[var(--portal-link)]">{metodo === 'boleto' ? <IconFileInvoice size={22} aria-hidden /> : <IconCreditCard size={22} aria-hidden />}</span>
          <p>
            <strong className="block text-[var(--portal-texto)]">{metodo === 'boleto' ? 'Como funciona o boleto' : modalidade === 'avista' ? 'Como funciona a cobrança' : 'Como funciona a assinatura'}</strong>
            {metodo === 'boleto'
              ? 'Depois de gerar, pague no app do banco, no internet banking ou na lotérica. A confirmação leva até 2 dias úteis.'
              : modalidade === 'avista'
                ? `O valor de ${formatCurrency(valor / 100)} é cobrado agora no cartão, em até 12x.`
                : `A primeira cobrança de ${formatCurrency(valor / 100)} é feita agora e se repete todo mês, até você cancelar.`}
          </p>
        </div>
      )}

      {erro && <p role="alert" className="rounded-lg border border-[var(--portal-erro)]/40 bg-[color-mix(in_srgb,var(--portal-erro)_10%,transparent)] p-3 text-sm text-[var(--portal-erro)]">{erro}</p>}

      <button type="submit" disabled={enviando || (metodo === 'cartao' && sdk !== 'pronto')} className={`${primario} min-h-14 text-base`}>
        <IconLock size={18} aria-hidden /> {enviando ? 'Processando…' : metodo === 'pix' ? `Gerar Pix de ${formatCurrency(valor / 100)}` : metodo === 'boleto' ? `Gerar boleto de ${formatCurrency(valor / 100)}` : `Pagar ${formatCurrency(valor / 100)}`}
      </button>
    </form>
  )
}
