import Link from 'next/link'
import { notFound } from 'next/navigation'
import { IconArrowLeft, IconMapPin } from '@tabler/icons-react'
import { clienteComPosVenda } from '@/utils/pos-venda/repositorio'
import { acompanhamentoDoCliente } from '@/utils/pos-venda/acompanhamento'
import { idPosVendaValido, servicosInclusos } from '@/utils/pos-venda/modelo'
import SegurancaCliente from '../SegurancaCliente'
import QuitacaoCliente from '../QuitacaoCliente'

export const dynamic = 'force-dynamic'

export default async function AcompanharPage({ params }: { params: Promise<{ contratoId: string }> }) {
  const cliente = await clienteComPosVenda()
  const { contratoId } = await params
  if (!cliente || !idPosVendaValido(contratoId)) notFound()
  const dados = await acompanhamentoDoCliente(contratoId, cliente.documento)
  if (!dados) notFound()
  const inclusos = servicosInclusos(dados.servico)

  return (
    <main className="mx-auto w-full max-w-5xl space-y-10 px-5 py-9 sm:px-8 sm:py-14">
      <Link href="/area-do-cliente/pos-venda" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--portal-link)] hover:underline">
        <IconArrowLeft aria-hidden size={17} /> Voltar aos pacotes
      </Link>
      <header>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Acompanhamento do veículo</h1>
        <p className="mt-2 text-[var(--portal-secundario)]">{dados.veiculo}{dados.placa && ` · ${dados.placa}`}</p>
      </header>
      {inclusos.includes('juridico') && <SegurancaCliente dados={dados} />}
      {inclusos.includes('quitacao') && <QuitacaoCliente dados={dados} />}
      {inclusos.includes('rastreamento') && (
        <Link href={`/area-do-cliente/pos-venda/rastreamento/${contratoId}`} prefetch={false}
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--portal-borda)] px-4 py-3 font-semibold hover:bg-[var(--portal-selecao)]">
          <IconMapPin aria-hidden size={18} /> Ver o mapa do rastreamento
        </Link>
      )}
    </main>
  )
}
