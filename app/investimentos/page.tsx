import Link from 'next/link'
import { IconArrowRight, IconCar, IconClockHour4 } from '@tabler/icons-react'
import PublicHeader from '@/app/components/PublicHeader'
import CompartilharCarro from '@/app/components/investimentos/CompartilharCarro'
import { carregarVitrineInvestimentos } from '@/utils/investimentos/carros'
import { formatarPercentual, linkDoCarro } from '@/utils/investimentos/carros-modelo'
import { formatarCentavosInvestimento as moeda } from '@/utils/investimentos/modelo'
import { URL_SITE } from '@/utils/notificacoes/modelo'

export const dynamic = 'force-dynamic'
export const metadata = {
  title: 'Investimentos em carros | Liberty Car',
  description: 'Veja os carros abertos para investimento na Liberty Car, com meta, rendimento e prazo estimado.',
}

export default async function VitrineInvestimentosPage() {
  const carros = await carregarVitrineInvestimentos().catch(() => [])
  const base = process.env.NEXT_PUBLIC_SITE_URL || URL_SITE

  return (
    <>
      <PublicHeader />
      <main className="mx-auto w-full max-w-7xl space-y-8 px-4 py-10 md:px-8 md:py-16">
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-neutral-200 pb-5 adobe-dark:border-adobe-line">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-neutral-900 sm:text-4xl adobe-dark:text-adobe-text-hi">Investimentos em carros</h1>
            <p className="mt-2 max-w-2xl text-sm text-neutral-600 adobe-dark:text-adobe-text-md">
              Escolha um carro, defina quanto quer investir e resgate em 30 dias ou quando ele for vendido. Para investir, entre na Área do Cliente.
            </p>
          </div>
          <p className="text-sm text-neutral-600 adobe-dark:text-adobe-text-md">
            {carros.length} {carros.length === 1 ? 'carro aberto' : 'carros abertos'}
          </p>
        </header>

        {carros.length === 0 ? (
          <p className="rounded-2xl border border-neutral-200 bg-white p-6 text-neutral-600 adobe-dark:border-adobe-line adobe-dark:bg-transparent adobe-dark:text-adobe-text-md">
            Nenhum carro aberto para investimento no momento. Volte em breve.
          </p>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {carros.map((c) => (
              <li key={c.id} className="flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white adobe-dark:border-adobe-line adobe-dark:bg-transparent">
                <div className="relative aspect-16/10 overflow-hidden bg-neutral-100">
                  {c.foto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.foto} alt={c.nome} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-neutral-400"><IconCar size={36} aria-hidden /></div>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-4 p-5">
                  <div>
                    <h2 className="text-lg font-bold leading-snug text-neutral-900 adobe-dark:text-adobe-text-hi">{c.nome}</h2>
                    {c.placa && <p className="text-xs text-neutral-500">Placa {c.placa}</p>}
                  </div>
                  <div>
                    <progress className="h-2 w-full" value={Math.min(c.captadoCentavos, c.metaCentavos)} max={c.metaCentavos} aria-label={`Captação de ${c.nome}`} />
                    <p className="mt-1 text-xs text-neutral-600 adobe-dark:text-adobe-text-md">
                      {moeda(c.captadoCentavos)} de {moeda(c.metaCentavos)} · faltam {moeda(c.faltaCentavos)}
                    </p>
                  </div>
                  <p className="text-sm text-neutral-800 adobe-dark:text-adobe-text-hi">
                    Rendimento: <strong>{formatarPercentual(c.taxas.d30)}</strong> em 30 dias ou <strong>{formatarPercentual(c.taxas.venda)}</strong> na venda.
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-neutral-600 adobe-dark:text-adobe-text-md">
                    <IconClockHour4 size={15} aria-hidden /> Retorno estimado em {c.prazoEstimadoDias} dias · aporte mínimo {moeda(c.minimoCentavos)}
                  </p>
                  <div className="mt-auto flex flex-col gap-2 sm:flex-row">
                    <Link href={linkDoCarro('', c.id)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-liberty px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-liberty">
                      Investir <IconArrowRight size={16} aria-hidden />
                    </Link>
                    <CompartilharCarro url={linkDoCarro(base, c.id)} nome={c.nome}
                      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-neutral-200 px-4 py-2.5 text-sm font-bold text-neutral-700 hover:border-liberty hover:text-liberty adobe-dark:border-adobe-line adobe-dark:text-adobe-text-hi" />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-neutral-500">
          O rendimento é o definido pela Liberty para cada carro e confirmado quando o pagamento é aprovado. Prazos de retorno são estimativas.
        </p>
      </main>
    </>
  )
}
