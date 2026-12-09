import { notFound } from 'next/navigation'
import { carregarPosVendaCliente, clienteComPosVenda } from '@/utils/pos-venda/repositorio'
import { acompanharServicosAtivos } from '@/utils/pos-venda/servicos'
import { servicosInclusos } from '@/utils/pos-venda/modelo'
import { carregarCatalogo } from '@/utils/pos-venda/catalogo'
import { sincronizarContratoMP } from '@/utils/pos-venda/mercadopago'
import { idPosVendaValido } from '@/utils/pos-venda/modelo'
import { contaConfiavel } from '@/utils/portal/modelo'
import { carregarCarrosComprador } from '@/utils/veiculos/documentos-cliente'
import PainelPosVendaCliente from './PainelPosVendaCliente'
import MeusCarros from '../MeusCarros'

export default async function PosVendaClientePage({ searchParams }: { searchParams: Promise<{ contrato?: string }> }) {
  const cliente = await clienteComPosVenda()
  if (!cliente) notFound()
  // Volta do checkout do Mercado Pago: confere o pagamento antes de montar a tela.
  const { contrato: retorno } = await searchParams
  if (retorno && idPosVendaValido(retorno)) await sincronizarContratoMP(retorno, cliente.documento).catch(() => null)
  const [{ veiculos, contratos }, catalogo] = await Promise.all([carregarPosVendaCliente(cliente), carregarCatalogo()])
  const acompanhamentos = Object.fromEntries(await Promise.all(veiculos.flatMap((veiculo) => {
    const ativos = contratos.filter((contrato) => contrato.veiculoId === veiculo.id && contrato.situacao === 'ativo' &&
      servicosInclusos(contrato.servico).some((servico) => servico === 'juridico' || servico === 'quitacao'))
    if (!ativos.length) return []
    return [acompanharServicosAtivos(cliente.documento, veiculo.id, veiculo.vinculo, ativos).then((retorno) => [veiculo.id, retorno] as const)]
  })))

  const carros = await carregarCarrosComprador(cliente.documento, contaConfiavel(cliente.cadastro))

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-5 py-9 sm:px-8 sm:py-14">
      <header>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Pacotes e serviços</h1>
        <p className="mt-2 text-[var(--portal-secundario)]">Conheça os pacotes Liberty Car e consulte serviços, propostas e mensalidades dos seus veículos.</p>
      </header>
      <MeusCarros carros={carros} />
      <PainelPosVendaCliente veiculos={veiculos.map(({ id, nome, placa }) => ({ id, nome, placa }))} contratos={contratos} acompanhamentos={acompanhamentos} catalogo={catalogo}
        chavePublica={(process.env.MERCADOPAGO_PUBLIC_KEY || process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY || undefined)} documento={cliente.documento} />
    </main>
  )
}
