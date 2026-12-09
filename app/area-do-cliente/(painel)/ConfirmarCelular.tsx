'use client'

import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { RecaptchaVerifier, signInWithPhoneNumber, signOut, type ConfirmationResult } from 'firebase/auth'
const authPortal = async () => (await import('../entrar/authPortal')).authPortal()
import { confirmarCelularDocumentos, verificarCelularDocumentos } from '../actions'

function mensagemSms(erro: unknown) {
  switch ((erro as { code?: string } | null)?.code) {
    case 'auth/invalid-verification-code':
    case 'auth/code-expired': return 'Código incorreto ou expirado. Confira o SMS ou peça um novo código.'
    case 'auth/too-many-requests': return 'Muitos envios para este número. Aguarde um pouco e tente de novo.'
    case 'auth/invalid-phone-number': return 'Celular inválido. Informe o DDD e o número.'
    case 'auth/captcha-check-failed':
    case 'auth/invalid-app-credential': return 'Não foi possível validar que você não é um robô. Recarregue a página e tente de novo.'
    default: return 'Não foi possível enviar ou confirmar o SMS. Tente novamente em instantes.'
  }
}

const campo = 'mt-1 w-full rounded-lg border border-[var(--portal-borda)] bg-transparent px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-[var(--portal-foco)]'
const botao = 'inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg bg-[var(--portal-acao)] px-4 py-2 text-sm font-semibold text-[var(--portal-acao-texto)] hover:bg-[var(--portal-acao-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-foco)] disabled:cursor-not-allowed disabled:opacity-55'

/** Libera contrato de venda e CRLV: confirma, por SMS, que o celular é o mesmo que a Liberty tem no cadastro do veículo. */
export default function ConfirmarCelular() {
  const router = useRouter()
  const [passo, setPasso] = useState<'celular' | 'codigo'>('celular')
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  const confirmacao = useRef<ConfirmationResult | null>(null)
  const recaptcha = useRef<RecaptchaVerifier | null>(null)
  const area = useRef<HTMLDivElement>(null)

  useEffect(() => () => {
    recaptcha.current?.clear()
    recaptcha.current = null
    void authPortal().then((auth) => signOut(auth)).catch(() => {})
  }, [])

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const celular = String(new FormData(evento.currentTarget).get('celular') ?? '')
    setMensagem(null)
    iniciar(async () => {
      const verificado = await verificarCelularDocumentos(celular)
      if (!verificado.sucesso) { setMensagem(verificado.erro ?? 'Não foi possível verificar agora.'); return }
      try {
        recaptcha.current?.clear()
        const alvo = document.createElement('div')
        area.current!.replaceChildren(alvo)
        recaptcha.current = new RecaptchaVerifier(await authPortal(), alvo, { size: 'invisible' })
        confirmacao.current = await signInWithPhoneNumber(await authPortal(), verificado.telefone, recaptcha.current)
        setPasso('codigo')
      } catch (erro) {
        recaptcha.current?.clear()
        recaptcha.current = null
        area.current?.replaceChildren()
        setMensagem(mensagemSms(erro))
      }
    })
  }

  function confirmar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const codigo = String(new FormData(evento.currentTarget).get('codigo') ?? '').replace(/\D/g, '')
    setMensagem(null)
    iniciar(async () => {
      try {
        const credencial = await confirmacao.current!.confirm(codigo)
        const resultado = await confirmarCelularDocumentos(await credencial.user.getIdToken())
        if (!resultado.sucesso) { setMensagem(resultado.erro ?? 'Não foi possível confirmar.'); return }
        router.refresh()
      } catch (erro) {
        setMensagem(mensagemSms(erro))
      }
    })
  }

  return (
    <div className="space-y-3 rounded-xl border border-[var(--portal-divisor)] p-4">
      <div ref={area} />
      <p className="text-sm">Para ver o contrato de venda e o CRLV, confirme que o celular é seu. Enviamos um código por SMS para o número que a Liberty tem no seu cadastro.</p>
      {passo === 'celular' ? (
        <form method="post" onSubmit={enviar} className="space-y-3">
          <label className="block text-sm font-medium">Celular com DDD
            <input name="celular" type="tel" required inputMode="tel" maxLength={20} autoComplete="tel" placeholder="Ex.: (14) 99999-9999" className={campo} />
          </label>
          <button type="submit" disabled={pendente} className={botao}>{pendente ? 'Aguarde…' : 'Enviar código por SMS'}</button>
        </form>
      ) : (
        <form method="post" onSubmit={confirmar} className="space-y-3">
          <label className="block text-sm font-medium">Código recebido por SMS
            <input name="codigo" required inputMode="numeric" maxLength={6} autoComplete="one-time-code" placeholder="Ex.: 123456" className={campo} />
          </label>
          <button type="submit" disabled={pendente} className={botao}>{pendente ? 'Confirmando…' : 'Confirmar e liberar documentos'}</button>
        </form>
      )}
      {mensagem && <p role="alert" className="text-sm text-[var(--portal-erro)]">{mensagem}</p>}
    </div>
  )
}
