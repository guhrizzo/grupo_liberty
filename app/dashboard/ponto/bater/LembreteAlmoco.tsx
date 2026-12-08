'use client'

import { useEffect, useState } from 'react'
import { lembreteAlmocoAtivo, salvarLembreteAlmoco } from './lembrete-actions'

const WORKER = '/ponto-push.js'

function aceitaPush() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

export default function LembreteAlmoco({ chave }: { chave: string }) {
  const [ativo, setAtivo] = useState(false)
  const [ocupado, setOcupado] = useState(true)
  const [cabivel, setCabivel] = useState(true)
  const [mensagem, setMensagem] = useState('')

  useEffect(() => {
    async function carregar() {
      if (!aceitaPush()) {
        setCabivel(false)
        return
      }
      const registro = await navigator.serviceWorker.register(WORKER)
      const inscricao = await registro.pushManager.getSubscription()
      if (inscricao) setAtivo(await lembreteAlmocoAtivo(inscricao.endpoint))
    }
    void carregar()
      .catch(() => setMensagem('Não foi possível verificar o lembrete neste celular.'))
      .finally(() => setOcupado(false))
  }, [])

  async function alternar() {
    setOcupado(true)
    setMensagem('')
    try {
      if (!ativo && await Notification.requestPermission() !== 'granted') {
        setMensagem('Permita as notificações deste site nos ajustes do celular.')
        return
      }
      await navigator.serviceWorker.register(WORKER)
      const registro = await navigator.serviceWorker.ready
      let inscricao = await registro.pushManager.getSubscription()
      if (!inscricao && !ativo) {
        inscricao = await registro.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: chave,
        })
      }
      if (inscricao) {
        const { endpoint, keys } = inscricao.toJSON()
        if (!endpoint || !keys?.p256dh || !keys.auth ||
            !await salvarLembreteAlmoco({ endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }, !ativo)) {
          throw new Error('Falha ao salvar a inscrição.')
        }
        if (ativo) await inscricao.unsubscribe()
      }
      setAtivo(!ativo)
    } catch {
      setMensagem('Não foi possível atualizar o lembrete. Tente novamente.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <section className="space-y-2 rounded-xl border border-neutral-200 p-4 dark:border-neutral-700">
      <h2 className="font-semibold">Lembrete de volta do almoço</h2>
      <p className="text-sm">Receba um aviso no celular 10 minutos antes do fim do intervalo.</p>
      {cabivel ? (
        <button type="button" disabled={ocupado} onClick={alternar}
          className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60">
          {ativo ? 'Desativar neste celular' : 'Ativar neste celular'}
        </button>
      ) : (
        <p className="text-sm">No iPhone, adicione o site à Tela de Início e abra pelo ícone. Em outros celulares, use um navegador com suporte a notificações.</p>
      )}
      {mensagem && <p role="status" className="text-sm">{mensagem}</p>}
    </section>
  )
}
