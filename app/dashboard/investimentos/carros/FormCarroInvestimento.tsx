'use client'

import { useRef, useState, useTransition, type FormEvent } from 'react'
import { IconArrowLeft, IconArrowRight, IconPhotoPlus, IconX } from '@tabler/icons-react'
import { Button, Input, useToast } from '@/app/components/ui'
import { compactarFotos } from '@/app/components/investimentos/compactarFoto'
import type { CarroInvestimento } from '@/utils/investimentos/carros-modelo'
import { editarCarroInvestimento, salvarCarroInvestimento } from './actions'

const MAX_FOTOS = 20
type Foto = { id: string; url: string; arquivo?: File; salva?: string }

const percentual = (bp: number) => String(bp / 100).replace('.', ',')
const dinheiro = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Cadastro e edição de um carro. Em edição, as fotos já salvas podem ser removidas e reordenadas junto com as novas. */
export default function FormCarroInvestimento({ carro, onConcluido, onCancelar }: {
  carro?: CarroInvestimento & { id: string }
  onConcluido: () => void
  onCancelar: () => void
}) {
  const toast = useToast()
  const [pendente, iniciar] = useTransition()
  const [fotos, setFotos] = useState<Foto[]>(() =>
    (carro?.fotos?.length ? carro.fotos : carro?.foto ? [carro.foto] : []).map((url) => ({ id: crypto.randomUUID(), url, salva: url })))
  const [arrastando, setArrastando] = useState(false)
  const [origem, setOrigem] = useState<string>()
  const entrada = useRef<HTMLInputElement>(null)

  function adicionar(lista: FileList | File[]) {
    const novas = Array.from(lista).filter((a) => a.type.startsWith('image/'))
    const vagas = MAX_FOTOS - fotos.length
    if (novas.length > vagas) toast.error(`Máximo de ${MAX_FOTOS} fotos. ${vagas > 0 ? `Foram adicionadas só as primeiras ${vagas}.` : ''}`)
    setFotos((atuais) => [...atuais, ...novas.slice(0, Math.max(0, vagas)).map((arquivo) => ({ id: crypto.randomUUID(), arquivo, url: URL.createObjectURL(arquivo) }))])
  }
  const remover = (id: string) => setFotos((atuais) => {
    atuais.find((f) => f.id === id && f.arquivo) && URL.revokeObjectURL(atuais.find((f) => f.id === id)!.url)
    return atuais.filter((f) => f.id !== id)
  })
  const mover = (id: string, destino: number) => setFotos((atuais) => {
    const de = atuais.findIndex((f) => f.id === id)
    if (de < 0 || destino < 0 || destino >= atuais.length || de === destino) return atuais
    const copia = [...atuais]
    const [item] = copia.splice(de, 1)
    copia.splice(destino, 0, item)
    return copia
  })

  function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const dados = new FormData(evento.currentTarget)
    if (fotos.length === 0) { toast.error('Adicione ao menos uma foto do carro.'); return }
    iniciar(async () => {
      try {
        const novas = fotos.filter((f) => f.arquivo)
        for (const foto of await compactarFotos(novas.map((f) => f.arquivo as File))) dados.append('fotos', foto)
        dados.set('ordemFotos', JSON.stringify(fotos.map((f) => (f.salva ? { t: 'u', v: f.salva } : { t: 'n' }))))
        const r = carro ? await editarCarroInvestimento(carro.id, dados) : await salvarCarroInvestimento(dados)
        if (r.erro) toast.error(r.erro)
        else {
          toast.success(carro ? 'Carro atualizado.' : 'Carro aberto para captação.')
          fotos.forEach((f) => f.arquivo && URL.revokeObjectURL(f.url))
          onConcluido()
        }
      } catch { toast.error('Não foi possível salvar.') }
    })
  }

  return (
    <form method="post" onSubmit={salvar} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <Input name="nome" label="Nome do carro" required minLength={2} maxLength={100} placeholder="Ex.: Chevrolet Onix 1.0 LT 2021" defaultValue={carro?.nome} />
        <Input name="placa" label="Placa (opcional)" maxLength={10} placeholder="Ex.: ABC1D23" defaultValue={carro?.placa} />
      </div>
      <div className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-semibold">Fotos do carro</p>
          <span className="text-xs text-neutral-500">{fotos.length}/{MAX_FOTOS} · a primeira é a capa · arraste ou use as setas para reordenar</span>
        </div>
        <div
          onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setArrastando(true) } }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); setArrastando(false); adicionar(e.dataTransfer.files) } }}
          className={`flex flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center text-sm transition-colors ${arrastando ? 'border-liberty bg-liberty/10' : 'border-neutral-200/40'}`}
        >
          <IconPhotoPlus size={28} aria-hidden className="text-neutral-500" />
          <p>Arraste novas fotos aqui ou</p>
          <Button type="button" size="sm" variant="secondary" disabled={fotos.length >= MAX_FOTOS} onClick={() => entrada.current?.click()}>Escolher fotos</Button>
          <p className="text-xs text-neutral-500">Até {MAX_FOTOS} imagens. As novas são reduzidas automaticamente antes do envio.</p>
          <input ref={entrada} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-label="Selecionar fotos do carro"
            onChange={(e) => { if (e.target.files) adicionar(e.target.files); e.target.value = '' }} />
        </div>
        {fotos.length > 0 && (
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {fotos.map((f, i) => (
              <li key={f.id} draggable
                onDragStart={() => setOrigem(f.id)} onDragEnd={() => setOrigem(undefined)}
                onDragOver={(e) => { if (origem) e.preventDefault() }}
                onDrop={(e) => { if (origem) { e.preventDefault(); mover(origem, i); setOrigem(undefined) } }}
                className={`relative cursor-grab overflow-hidden rounded-lg border border-neutral-200/30 ${origem === f.id ? 'opacity-40' : ''}`}>
                <img src={f.url} alt={`Foto ${i + 1}`} draggable={false} className="aspect-[4/3] w-full object-cover" />
                {i === 0 && <span className="absolute left-1.5 top-1.5 rounded bg-liberty px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">Capa</span>}
                <span className="absolute right-1.5 top-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-bold text-white">{i + 1}</span>
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-black/60 p-1 text-white">
                  <div className="flex">
                    <button type="button" aria-label={`Mover foto ${i + 1} para a esquerda`} disabled={i === 0} className="rounded p-0.5 hover:bg-white/20 disabled:opacity-30" onClick={() => mover(f.id, i - 1)}><IconArrowLeft size={14} aria-hidden /></button>
                    <button type="button" aria-label={`Mover foto ${i + 1} para a direita`} disabled={i === fotos.length - 1} className="rounded p-0.5 hover:bg-white/20 disabled:opacity-30" onClick={() => mover(f.id, i + 1)}><IconArrowRight size={14} aria-hidden /></button>
                  </div>
                  {i > 0 && <button type="button" className="rounded px-1.5 py-0.5 text-[11px] font-semibold hover:bg-white/20" onClick={() => mover(f.id, 0)}>Capa</button>}
                  <button type="button" aria-label={`Remover foto ${i + 1}`} className="rounded p-0.5 hover:bg-white/20" onClick={() => remover(f.id)}><IconX size={14} aria-hidden /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input name="prazo" label="Prazo do retorno estimado (dias)" required inputMode="numeric" pattern="[0-9]{1,3}" maxLength={3} placeholder="Ex.: 20 ou 30" defaultValue={carro?.prazoEstimadoDias ?? ''} />
        <Input name="meta" label="Meta de captação (R$)" required inputMode="decimal" placeholder="Ex.: 50.000,00" defaultValue={carro ? dinheiro(carro.metaCentavos) : ''} />
        <Input name="minimo" label="Aporte mínimo (R$)" required inputMode="decimal" placeholder="Ex.: 1.000,00" defaultValue={carro ? dinheiro(carro.minimoCentavos) : ''} />
      </div>
      <fieldset className="space-y-4 border-t border-neutral-200/20 pt-5">
        <legend className="text-sm font-semibold">Rendimento (%)</legend>
        {carro && <p className="text-xs text-neutral-500">Aportes já confirmados mantêm o percentual de quando foram pagos. A mudança vale para os próximos.</p>}
        <div className="grid gap-4">
          <div className="space-y-3 rounded-xl border border-neutral-200/30 p-4">
            <p className="text-sm font-medium">1ª rodada do investidor</p>
            <div className="grid grid-cols-2 gap-4">
              <Input name="primeira30" label="30 dias" required inputMode="decimal" defaultValue={carro ? percentual(carro.taxas.primeira.d30) : '10'} placeholder="Ex.: 10" />
              <Input name="primeiraVenda" label="Na venda" required inputMode="decimal" defaultValue={carro ? percentual(carro.taxas.primeira.venda) : '10'} placeholder="Ex.: 10" />
            </div>
          </div>
          <div className="space-y-3 rounded-xl border border-neutral-200/30 p-4">
            <p className="text-sm font-medium">Demais rodadas</p>
            <div className="grid grid-cols-2 gap-4">
              <Input name="demais30" label="30 dias" required inputMode="decimal" defaultValue={carro ? percentual(carro.taxas.demais.d30) : '8'} placeholder="Ex.: 8" />
              <Input name="demaisVenda" label="Na venda" required inputMode="decimal" defaultValue={carro ? percentual(carro.taxas.demais.venda) : '8'} placeholder="Ex.: 8" />
            </div>
          </div>
        </div>
      </fieldset>
      {/* Fixo no fundo do modal: os botões ficam à vista mesmo com o formulário rolado (-6 desfaz o padding do Modal). */}
      <div className="sticky -bottom-6 z-10 -mx-6 -mb-6 flex justify-end gap-3 border-t border-neutral-200 bg-white px-6 py-4 neon-theme:border-[var(--color-line)] neon-theme:bg-[var(--color-bg-1)] adobe-dark:border-adobe-line adobe-dark:bg-adobe-bg-2">
        <Button type="button" variant="secondary" onClick={onCancelar}>Cancelar</Button>
        <Button type="submit" loading={pendente}>{carro ? 'Salvar alterações' : 'Abrir captação'}</Button>
      </div>
    </form>
  )
}
