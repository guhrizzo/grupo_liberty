'use client'

import { useEffect, useRef, useState } from 'react'
import { IconArrowLeft, IconCheck, IconCopy, IconCreditCard, IconExternalLink, IconFileInvoice, IconLock, IconQrcode } from '@tabler/icons-react'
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

const icones = { pix: IconQrcode, cartao: IconCreditCard, boleto: IconFileInvoice } as const
const campo = 'min-h-12 w-full rounded-lg border border-[var(--portal-borda)] bg-[var(--portal-fundo)] px-3.5 py-2.5 text-sm text-[var(--portal-texto)] placeholder:text-[var(--portal-placeholder)] focus-visible:border-[var(--portal-foco)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--portal-foco)]'
const campoSeguro = 'h-12 w-full overflow-hidden rounded-lg border border-[var(--portal-borda)] bg-[var(--portal-fundo)] px-3 focus-within:border-[var(--portal-foco)] focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-[var(--portal-foco)] [&_iframe]:!h-full'
const rotulo = 'mb-1.5 block text-sm font-medium text-[var(--portal-rotulo)]'
const botao = 'inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-link)] disabled:cursor-not-allowed disabled:opacity-55'
const primario = `${botao} bg-[var(--portal-acao)] text-[var(--portal-acao-texto)] hover:bg-[var(--portal-acao-hover)]`
const secundario = `${botao} border border-[var(--portal-borda)] hover:bg-[var(--portal-selecao)]`

const mascaraCep = (v: string) => v.replace(/\D/g, '').slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2')

type Fase = 'formulario' | 'pix' | 'boleto' | 'analise' | 'aprovado'

export default function CheckoutPacote({ nome, valor, modalidade, chavePublica, documento, onPagar, onConferir, onVoltar, onConcluir }: {
  nome: string
  valor: number
  modalidade: Modalidade
  chavePublica: string
  documento: string
  onPagar: (pagamento: PagamentoCheckout) => Promise<ResultadoCheckout>
  onConferir: (contratoId: string) => Promise<{ ativo: boolean; cancelado: boolean }>
  onVoltar: () => void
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
      const numero = mp.current.fields.create('cardNumber', { placeholder: '0000 0000 0000 0000', style: estilo }).mount('mp-numero')
      campos.current = [
        numero,
        mp.current.fields.create('expirationDate', { placeholder: 'MM/AA', style: estilo }).mount('mp-validade'),
        mp.current.fields.create('securityCode', { placeholder: '123', style: estilo }).mount('mp-cvv'),
      ]
      numero.on('binChange', async ({ bin }) => {
        if (!bin || bin === cartao.current.bin || !mp.current) { if (!bin) cartao.current = {}; return }
        cartao.current = { bin }
        try {
          const { results } = await mp.current.getPaymentMethods({ bin })
          const cartaoCredito = results.find((r) => r.payment_type_id === 'credit_card') ?? results[0]
          if (!cartaoCredito) return
          cartao.current = { bin, bandeira: cartaoCredito.id, emissor: cartaoCredito.issuer ? String(cartaoCredito.issuer.id) : undefined }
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

  const resumo = (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--portal-divisor)] bg-[var(--portal-fundo)] p-4">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{nome}</p>
        <p className="text-xs text-[var(--portal-secundario)]">{modalidade === 'avista' ? 'Pagamento único' : 'Assinatura mensal · cancele quando quiser'}</p>
      </div>
      <p className="shrink-0 text-xl font-bold tracking-tight">{formatCurrency(valor / 100)}</p>
    </div>
  )

  if (fase === 'aprovado') return (
    <div className="space-y-5 text-center" role="status">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-[color-mix(in_srgb,var(--portal-link)_15%,transparent)] text-[var(--portal-link)]"><IconCheck size={28} aria-hidden /></span>
      <div>
        <h3 className="text-lg font-semibold">Pagamento confirmado</h3>
        <p className="mt-1 text-sm text-[var(--portal-secundario)]">O {nome} já está ativo para o seu veículo.</p>
      </div>
      <button type="button" className={primario} onClick={onConcluir}>Ver meus serviços</button>
    </div>
  )

  if (fase === 'pix' && resultado?.pix) return (
    <div className="space-y-4">
      {resumo}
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

  if (fase === 'boleto' && resultado?.boleto) return (
    <div className="space-y-4">
      {resumo}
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

  if (fase === 'analise') return (
    <div className="space-y-4 text-center" role="status">
      {resumo}
      <p className="text-sm text-[var(--portal-secundario)]">Seu pagamento está em análise. O serviço é ativado assim que for aprovado; você pode fechar esta tela.</p>
      <button type="button" className={secundario} onClick={onConcluir}>Fechar</button>
    </div>
  )

  return (
    <form method="post" className="space-y-5" onSubmit={pagar} noValidate>
      {resumo}
      {metodos.length > 1 ? (
        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-sm font-semibold">Como você quer pagar?</legend>
          <div className={`grid gap-2 ${metodos.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {metodos.map((m) => {
              const Icone = icones[m]
              return (
                <label key={m} className="flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-[var(--portal-divisor)] bg-[var(--portal-fundo)] p-2 text-center text-xs font-semibold has-[:checked]:border-[var(--portal-link)] has-[:checked]:bg-[color-mix(in_srgb,var(--portal-link)_10%,transparent)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--portal-foco)]">
                  <input type="radio" name="metodo" value={m} checked={metodo === m} onChange={() => { setMetodo(m); setErro('') }} className="sr-only" />
                  <Icone size={22} aria-hidden className="text-[var(--portal-link)]" />
                  {rotuloMetodo[m]}
                </label>
              )
            })}
          </div>
        </fieldset>
      ) : (
        <p className="flex items-center gap-2 text-sm font-semibold"><IconCreditCard size={20} aria-hidden className="text-[var(--portal-link)]" /> Pagamento com cartão de crédito</p>
      )}

      {metodo === 'pix' && <p className="text-sm text-[var(--portal-secundario)]">Você recebe um QR Code e um código copia e cola. O serviço é ativado na hora em que o Pix é confirmado.</p>}

      {metodo === 'cartao' && (
        <div className="space-y-4">
          <div>
            <label htmlFor="mp-numero" className={rotulo}>Número do cartão</label>
            <div id="mp-numero" className={campoSeguro} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="mp-validade" className={rotulo}>Validade</label>
              <div id="mp-validade" className={campoSeguro} />
            </div>
            <div>
              <label htmlFor="mp-cvv" className={rotulo}>Código de segurança</label>
              <div id="mp-cvv" className={campoSeguro} />
            </div>
          </div>
          <div>
            <label htmlFor="mp-nome" className={rotulo}>Nome impresso no cartão</label>
            <input id="mp-nome" name="nomeCartao" autoComplete="cc-name" value={nomeCartao} onChange={(e) => setNomeCartao(e.target.value)} placeholder="Ex.: MARIA S SILVA" maxLength={60} className={`${campo} uppercase`} />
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

      {erro && <p role="alert" className="rounded-lg border border-[var(--portal-erro)]/40 bg-[color-mix(in_srgb,var(--portal-erro)_10%,transparent)] p-3 text-sm text-[var(--portal-erro)]">{erro}</p>}

      <div className="space-y-2.5">
        <button type="submit" disabled={enviando || (metodo === 'cartao' && sdk !== 'pronto')} className={primario}>
          {enviando ? 'Processando…' : metodo === 'pix' ? 'Gerar Pix' : metodo === 'boleto' ? 'Gerar boleto' : `Pagar ${formatCurrency(valor / 100)}`}
        </button>
        <button type="button" disabled={enviando} className={secundario} onClick={onVoltar}><IconArrowLeft size={18} aria-hidden /> Voltar</button>
      </div>
      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-[var(--portal-secundario)]">
        <IconLock size={14} aria-hidden /> Pagamento seguro processado pelo Mercado Pago. Os dados do cartão não passam pelos nossos servidores.
      </p>
    </form>
  )
}
