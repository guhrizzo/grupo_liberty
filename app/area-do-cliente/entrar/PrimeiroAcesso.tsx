'use client'

import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react'
import { RecaptchaVerifier, signInWithPhoneNumber, signOut, type ConfirmationResult } from 'firebase/auth'
import { IconArrowRight, IconEye, IconEyeOff, IconId, IconLock, IconMail } from '@tabler/icons-react'
import { concluirPrimeiroAcesso, verificarPrimeiroAcesso } from '../actions'
import { authPortal } from './authPortal'
import styles from './entrada.module.css'

type Passo = 'dados' | 'codigo' | 'senha'

function mensagemSms(erro: unknown) {
  const codigo = (erro as { code?: string } | null)?.code
  console.error('[primeiro-acesso] Falha no SMS:', codigo ?? erro)
  switch (codigo) {
    case 'auth/operation-not-allowed':
      return 'O envio de SMS ainda não está ativado no Firebase (Authentication, Sign-in method, Phone). Avise a equipe Liberty.'
    case 'auth/billing-not-enabled':
      return 'O envio de SMS exige o plano Blaze ativo no Firebase. Avise a equipe Liberty.'
    case 'auth/quota-exceeded':
      return 'O limite de SMS foi atingido. Tente novamente mais tarde.'
    case 'auth/unauthorized-domain':
      return 'Este endereço do site não está autorizado no Firebase (Authentication, Settings, Authorized domains).'
    case 'auth/invalid-verification-code':
    case 'auth/code-expired':
      return 'Código incorreto ou expirado. Confira o SMS ou peça um novo código.'
    case 'auth/too-many-requests':
      return 'O Firebase bloqueou temporariamente os envios de SMS para este número. Aguarde um pouco e tente de novo.'
    case 'auth/invalid-phone-number':
      return 'Celular inválido. Informe o DDD e o número.'
    case 'auth/captcha-check-failed':
    case 'auth/invalid-app-credential':
      return 'Não foi possível validar que você não é um robô. Recarregue a página e tente de novo.'
    default:
      return 'Não foi possível enviar ou confirmar o SMS. Tente novamente em instantes.'
  }
}

/** Primeiro acesso: CPF + celular, código por SMS e, depois, o e-mail e a senha que a pessoa escolher. */
export default function PrimeiroAcesso({ aoVoltar, aoEntrar }: { aoVoltar: () => void; aoEntrar: (email: string, senha: string) => void }) {
  const [passo, setPasso] = useState<Passo>('dados')
  const [documento, setDocumento] = useState('')
  const [celular, setCelular] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  const confirmacao = useRef<ConfirmationResult | null>(null)
  const idToken = useRef('')
  const recaptcha = useRef<RecaptchaVerifier | null>(null)
  const areaRecaptcha = useRef<HTMLDivElement>(null)

  useEffect(() => () => {
    recaptcha.current?.clear()
    recaptcha.current = null
    void signOut(authPortal()).catch(() => {})
  }, [])

  function enviarSms(evento?: FormEvent) {
    evento?.preventDefault()
    setMensagem(null)
    iniciar(async () => {
      const verificado = await verificarPrimeiroAcesso(documento, celular)
      if (!verificado.sucesso) {
        setMensagem(verificado.erro ?? 'Não foi possível verificar agora.')
        return
      }
      try {
        recaptcha.current?.clear()
        // O reCAPTCHA não aceita ser desenhado duas vezes no mesmo elemento: cada tentativa usa um elemento novo.
        const alvo = document.createElement('div')
        areaRecaptcha.current!.replaceChildren(alvo)
        recaptcha.current = new RecaptchaVerifier(authPortal(), alvo, { size: 'invisible' })
        confirmacao.current = await signInWithPhoneNumber(authPortal(), verificado.telefone, recaptcha.current)
        setPasso('codigo')
      } catch (erro) {
        recaptcha.current?.clear()
        recaptcha.current = null
        areaRecaptcha.current?.replaceChildren()
        setMensagem(mensagemSms(erro))
      }
    })
  }

  function confirmarCodigo(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const codigo = String(new FormData(evento.currentTarget).get('codigo') ?? '').replace(/\D/g, '')
    setMensagem(null)
    iniciar(async () => {
      try {
        const credencial = await confirmacao.current!.confirm(codigo)
        idToken.current = await credencial.user.getIdToken()
        setPasso('senha')
      } catch (erro) {
        setMensagem(mensagemSms(erro))
      }
    })
  }

  function criarAcesso(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const dados = new FormData(evento.currentTarget)
    const email = String(dados.get('email') ?? '').trim()
    const senha = String(dados.get('senha') ?? '')
    if (senha !== dados.get('confirmacao')) {
      setMensagem('As senhas precisam ser iguais.')
      return
    }
    setMensagem(null)
    iniciar(async () => {
      const resultado = await concluirPrimeiroAcesso(idToken.current, documento, email, senha)
      if (!resultado.sucesso) {
        setMensagem(resultado.erro ?? 'Não foi possível concluir.')
        return
      }
      await signOut(authPortal()).catch(() => {})
      aoEntrar(email, senha)
    })
  }

  const erro = mensagem && <p role="alert" className={styles.erro}>{mensagem}</p>
  const voltar = <button type="button" className={styles.reenviar} disabled={pendente} onClick={aoVoltar}>Voltar para entrar</button>

  return (
    <>
      <div ref={areaRecaptcha} />
      {passo === 'dados' && (
        <>
          <p className={styles.instrucao}>Primeiro acesso: informe o CPF do cadastro e o celular que você passou à Liberty. Vamos enviar um código por SMS.</p>
          <form method="post" onSubmit={enviarSms} className={styles.formulario}>
            <label className={styles.rotulo}>
              CPF
              <span className={styles.campoEmail}>
                <IconId aria-hidden size={20} stroke={1.7} />
                <input name="documento" required inputMode="numeric" maxLength={18} autoComplete="off" value={documento} onChange={(e) => setDocumento(e.target.value)} placeholder="Ex.: 000.000.000-00" className={styles.campo} />
              </span>
            </label>
            <label className={styles.rotulo}>
              Celular com DDD
              <input name="celular" type="tel" required inputMode="tel" maxLength={20} autoComplete="tel" value={celular} onChange={(e) => setCelular(e.target.value)} placeholder="Ex.: (14) 99999-9999" className={styles.campo} />
            </label>
            {erro}
            <button type="submit" disabled={pendente} className={styles.botao}>{pendente ? 'Aguarde…' : 'Enviar código por SMS'}<IconArrowRight aria-hidden size={19} /></button>
            {voltar}
          </form>
        </>
      )}
      {passo === 'codigo' && (
        <>
          <p className={styles.instrucao}>Enviamos um código de 6 dígitos para o seu celular. Digite-o abaixo.</p>
          <form method="post" onSubmit={confirmarCodigo} className={styles.formulario}>
            <label className={styles.rotulo}>
              Código recebido por SMS
              <input name="codigo" required inputMode="numeric" pattern="[0-9 ]{6,7}" maxLength={7} autoComplete="one-time-code" placeholder="Ex.: 123456" className={styles.campo} />
            </label>
            {erro}
            <button type="submit" disabled={pendente} className={styles.botao}>{pendente ? 'Confirmando…' : 'Confirmar código'}<IconArrowRight aria-hidden size={19} /></button>
            <button type="button" className={styles.reenviar} disabled={pendente} onClick={() => { setPasso('dados'); setMensagem(null) }}>Não recebi o código</button>
          </form>
        </>
      )}
      {passo === 'senha' && (
        <>
          <p className={styles.instrucao}>Celular confirmado. Agora escolha o e-mail e a senha que você vai usar para entrar.</p>
          <form method="post" onSubmit={criarAcesso} className={styles.formulario}>
            <label className={styles.rotulo}>
              E-mail
              <span className={styles.campoEmail}>
                <IconMail aria-hidden size={20} stroke={1.7} />
                <input name="email" type="email" required autoComplete="email" maxLength={254} placeholder="voce@exemplo.com" className={styles.campo} />
              </span>
            </label>
            <label className={styles.rotulo} htmlFor="senha-primeiro-acesso">Senha</label>
            <div className={`${styles.campoEmail} ${styles.campoSenha}`}>
              <IconLock aria-hidden size={20} stroke={1.7} />
              <input id="senha-primeiro-acesso" name="senha" type={mostrarSenha ? 'text' : 'password'} required minLength={8} maxLength={128} autoComplete="new-password" placeholder="Crie uma senha (mínimo 8 caracteres)" className={styles.campo} />
              <button type="button" className={styles.mostrarSenha} onClick={() => setMostrarSenha(!mostrarSenha)} aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}>
                {mostrarSenha ? <IconEyeOff aria-hidden size={19} /> : <IconEye aria-hidden size={19} />}
              </button>
            </div>
            <label className={styles.rotulo}>
              Confirmar senha
              <input name="confirmacao" type="password" required minLength={8} maxLength={128} autoComplete="new-password" placeholder="Digite a senha novamente" className={styles.campo} />
            </label>
            {erro}
            <button type="submit" disabled={pendente} className={styles.botao}>{pendente ? 'Criando acesso…' : 'Criar acesso e entrar'}<IconArrowRight aria-hidden size={19} /></button>
          </form>
        </>
      )}
    </>
  )
}
