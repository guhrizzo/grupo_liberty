import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getSessionUser, hasPageAccess } from '@/utils/permissions'
import { carregarCarrosInternos } from '@/utils/investimentos/carros'
import { URL_SITE } from '@/utils/notificacoes/modelo'
import PainelCarrosInvestimento from './PainelCarrosInvestimento'

export default async function CarrosInvestimentoPage() {
  const usuario = await getSessionUser()
  if (!usuario) redirect('/login')
  if (!hasPageAccess(usuario, 'investimentos')) redirect('/dashboard/demandas?error=acesso_negado')
  const dados = await carregarCarrosInternos()
  return (
    <main className="space-y-6">
      <header>
        <Link href="/dashboard/investimentos" className="text-sm text-neutral-600 hover:underline">← Investimentos</Link>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-neutral-900">Investimento em carros</h1>
        <p className="mt-1 text-sm text-neutral-600">Abra carros para captação, acompanhe os aportes e registre os resgates pagos.</p>
      </header>
      <PainelCarrosInvestimento {...dados} urlBase={process.env.NEXT_PUBLIC_SITE_URL || URL_SITE} />
    </main>
  )
}
