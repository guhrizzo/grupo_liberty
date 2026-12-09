import Image from 'next/image'
import { IconCar, IconDownload } from '@tabler/icons-react'
import ConfirmarCelular from './ConfirmarCelular'
import type { DocClienteResumo, PrazoQuitacao } from '@/utils/veiculos/documentos-cliente-modelo'

export type CarroCliente = { id: string; nome: string; placa: string; prazo: PrazoQuitacao; docs: DocClienteResumo[]; docsBloqueados: boolean; foto?: string | null }

const dataLonga = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'America/Sao_Paulo' })
const dataDia = (iso: string) => dataLonga.format(new Date(`${iso}T12:00:00-03:00`))
const hojeSp = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())

function textoPrazo(prazo: Exclude<PrazoQuitacao, null | { quitado: true }>) {
  const hoje = hojeSp()
  const dias = Math.round((Date.parse(`${prazo.ate}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / 86_400_000)
  const parcelas = `${prazo.restantes} ${prazo.restantes === 1 ? 'parcela restante' : 'parcelas restantes'}`
  if (dias < 0) return { destaque: 'Prazo vencido', detalhe: `${parcelas} · último vencimento em ${dataDia(prazo.ate)}. Fale com a equipe Liberty.` }
  if (dias === 0) return { destaque: 'Último vencimento é hoje', detalhe: parcelas }
  const meses = Math.floor(dias / 30)
  const restante = meses >= 1 ? `${meses} ${meses === 1 ? 'mês' : 'meses'}` : `${dias} ${dias === 1 ? 'dia' : 'dias'}`
  return { destaque: `Faltam cerca de ${restante}`, detalhe: `${parcelas} · quitação até ${dataDia(prazo.ate)}` }
}

export default function MeusCarros({ carros, titulo = 'Meu carro' }: { carros: CarroCliente[]; titulo?: string }) {
  if (!carros.length) return null
  return (
    <section aria-labelledby="meus-carros" className="space-y-3">
      <h2 id="meus-carros" className="text-xl font-semibold">{titulo}</h2>
      <ul className="grid gap-4 md:grid-cols-2">
        {carros.map(({ id, nome, placa, prazo, docs, docsBloqueados, foto }) => {
          const resumo = prazo && !('quitado' in prazo) ? textoPrazo(prazo) : null
          return (
            <li key={id} className="overflow-hidden rounded-2xl border border-[var(--portal-divisor)] bg-[var(--portal-campo)]">
              <div className="relative grid aspect-video place-items-center bg-[var(--portal-lateral)] text-[var(--portal-secundario)]">
                {foto ? (
                  <Image src={foto} alt={nome} fill unoptimized referrerPolicy="no-referrer" sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-sm"><IconCar size={28} aria-hidden /><span>Foto indisponível</span></div>
                )}
              </div>
              <div className="space-y-4 p-5">
              <div className="flex items-start gap-3">
                <IconCar size={24} aria-hidden className="mt-0.5 shrink-0 text-[var(--portal-link)]" />
                <div className="min-w-0">
                  <h3 className="font-semibold">{nome}</h3>
                  {placa && <p className="text-sm text-[var(--portal-secundario)]">Placa {placa}</p>}
                </div>
              </div>

              {prazo && (
                <div>
                  <p className="text-sm text-[var(--portal-secundario)]">Prazo para quitar</p>
                  {'quitado' in prazo ? (
                    <p className="font-semibold">Veículo quitado. Todas as parcelas foram pagas.</p>
                  ) : (
                    <>
                      <p className="font-semibold">{resumo?.destaque}</p>
                      <p className="text-sm text-[var(--portal-secundario)]">{resumo?.detalhe}</p>
                    </>
                  )}
                </div>
              )}

              <div>
                <p className="mb-1 text-sm text-[var(--portal-secundario)]">Documentos</p>
                {docsBloqueados ? (
                  <ConfirmarCelular />
                ) : docs.length ? (
                  <ul className="space-y-1.5">
                    {docs.map(({ tipo, nome: rotulo }) => (
                      <li key={tipo}>
                        <a
                          href={`/area-do-cliente/pos-venda/documentos/${id}/${tipo}`}
                          target="_blank" rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded text-sm font-semibold text-[var(--portal-link)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-foco)]"
                        >
                          <IconDownload size={16} aria-hidden /> {rotulo}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-[var(--portal-secundario)]">A equipe ainda não disponibilizou os documentos.</p>
                )}
              </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
