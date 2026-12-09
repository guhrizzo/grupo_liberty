'use client'

import { useRef, useState, useTransition, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth'
import { IconArrowRight, IconEye, IconEyeOff, IconId, IconLock, IconMail } from '@tabler/icons-react'
import GoogleIcon from '@/app/components/GoogleIcon'
import { entrarPortal, entrarPortalComDocumento, registrarClientePortal, registrarIndicadoPortal, solicitarRedefinicaoPortal } from '../actions'
import { maskCPFCNPJ } from '@/utils/masks'
import { authPortal } from './authPortal'
import PrimeiroAcesso from './PrimeiroAcesso'
import styles from './entrada.module.css'

type Modo = 'entrar' | 'cadastro'

function mensagemFirebase(erro: unknown) {
  const codigo = (erro as { code?: string } | null)?.code
  switch (codigo) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha incorretos.'
    case 'auth/email-already-in-use':
    case 'auth/account-exists-with-different-credential':
      return 'Já existe uma conta com esse e-mail. Entre pelo método que você usou no cadastro.'
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'A senha não atende aos requisitos de segurança. Escolha uma senha mais forte.'
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'O login com Google foi cancelado.'
    case 'auth/popup-blocked':
      return 'Permita que o navegador abra a janela do Google e tente novamente.'
    case 'auth/too-many-requests':
      return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.'
    default:
      return 'Não foi possível concluir o acesso. Tente novamente.'
  }
}

export default function FormEntrada({ destino, carro, codigoIndicacao }: { destino?: string; carro?: string; codigoIndicacao?: string }) {
  const router = useRouter()
  const [modo, setModo] = useState<Modo>(codigoIndicacao ? 'cadastro' : 'entrar')
  const [recuperando, setRecuperando] = useState(false)
  const [primeiroAcesso, setPrimeiroAcesso] = useState(false)
  const [email, setEmail] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean } | null>(null)
  const [pendente, iniciar] = useTransition()
  const formulario = useRef<HTMLFormElement>(null)
  // Entrou com o Google mas ainda não tem cadastro: falta só nome, CPF e celular (a sessão do Google fica aberta até concluir).
  const [completar, setCompletar] = useState<{ nome: string; email: string } | null>(null)
  const manterSessao = useRef(false)
  const cadastro = modo === 'cadastro'
  // Cadastro aberto: a pessoa cria a conta com e-mail e senha, informando nome, CPF e telefone.
  // Com link de indicação, o cadastro também registra a indicação.
  const indicado = cadastro && !!codigoIndicacao
  const destinoUrl = destino ? `/area-do-cliente/entrar?destino=${encodeURIComponent(destino)}${carro ? `&carro=${encodeURIComponent(carro)}` : ''}` : null

  function trocarModo(novoModo: Modo) {
    if (modo === novoModo) return
    setModo(novoModo)
    if (!email.includes('@')) setEmail('')
    setMostrarSenha(false)
    setMensagem(null)
  }

  function autenticar(dados?: FormData, pessoaGoogle?: { nome: string; cpf: string; telefone: string }) {
    setMensagem(null)
    iniciar(async () => {
      const auth = authPortal()

      try {
        const email = String(dados?.get('email') ?? '').trim()
        const senha = String(dados?.get('senha') ?? '')
        // No login, o campo aceita CPF/CNPJ (ou e-mail). Documento entra pelo servidor, sem expor o e-mail do cadastro.
        if (dados && !cadastro && !email.includes('@')) {
          const resultado = await entrarPortalComDocumento(email, senha)
          if (resultado.erro) {
            setMensagem({ erro: true, texto: resultado.erro })
            return
          }
          if (destinoUrl) window.location.replace(destinoUrl)
          else router.replace('/area-do-cliente')
          return
        }
        if (dados && cadastro && senha !== dados.get('confirmacao')) {
          setMensagem({ erro: true, texto: 'As senhas precisam ser iguais.' })
          return
        }

        // Conta já existente (ex.: usuário interno com o mesmo e-mail): no cadastro, a senha atual dela comprova que é a pessoa.
        let contaExistente = false
        let credencial
        if (dados && cadastro) {
          try {
            credencial = await createUserWithEmailAndPassword(auth, email, senha)
          } catch (erro) {
            if ((erro as { code?: string } | null)?.code !== 'auth/email-already-in-use') throw erro
            try {
              credencial = await signInWithEmailAndPassword(auth, email, senha)
              contaExistente = true
            } catch {
              setMensagem({ erro: true, texto: 'Este e-mail já tem uma conta. Se você entra com o Google (como no acesso interno), use o botão "Cadastrar com Google" logo abaixo, sem senha. Se a conta tem senha, digite a senha atual dela.' })
              return
            }
          }
        } else {
          credencial = dados
            ? await signInWithEmailAndPassword(auth, email, senha)
            : await signInWithPopup(auth, new GoogleAuthProvider())
        }

        if (cadastro && (dados || pessoaGoogle)) {
          const pessoa = pessoaGoogle ?? { nome: String(dados?.get('nome') ?? ''), cpf: String(dados?.get('cpf') ?? ''), telefone: String(dados?.get('telefone') ?? '') }
          const idToken = await credencial.user.getIdToken()
          const registro = codigoIndicacao ? await registrarIndicadoPortal(idToken, codigoIndicacao, pessoa) : await registrarClientePortal(idToken, pessoa)
          if ('erro' in registro) {
            // Desfaz a conta criada para a pessoa poder corrigir os dados e tentar de novo.
            if (!contaExistente && !pessoaGoogle) await credencial.user.delete().catch(() => {})
            setMensagem({ erro: true, texto: registro.erro })
            return
          }
        }

        if (!credencial.user.emailVerified) {
          if (cadastro || dados?.get('reenviar') === '1') {
            await sendEmailVerification(credencial.user)
            trocarModo('entrar')
            setMensagem({ erro: false, texto: 'Enviamos um link de confirmação. Confirme seu e-mail e volte para entrar.' })
          } else {
            setMensagem({ erro: true, texto: 'Confirme seu e-mail antes de entrar ou solicite um novo link abaixo.' })
          }
          return
        }

        const resultado = await entrarPortal(await credencial.user.getIdToken())
        if ('semCadastro' in resultado && resultado.semCadastro && !dados) {
          // Entrou com o Google, mas ainda não tem cadastro de cliente: pede só os dados que faltam.
          manterSessao.current = true
          setCompletar({ nome: credencial.user.displayName ?? '', email: credencial.user.email ?? '' })
          return
        }
        if (resultado.erro) {
          setMensagem({ erro: true, texto: resultado.erro })
          return
        }
        if (destinoUrl) window.location.replace(destinoUrl)
        else router.replace('/area-do-cliente')
      } catch (erro) {
        const codigo = (erro as { code?: string } | null)?.code
        const senhaErrada = !cadastro && !!dados && (codigo === 'auth/invalid-credential' || codigo === 'auth/wrong-password')
        setMensagem({
          erro: true,
          texto: senhaErrada
            ? 'E-mail ou senha incorretos. Se você sempre entrou com o Google, essa conta não tem senha: use o botão "Entrar com Google" acima.'
            : mensagemFirebase(erro),
        })
      } finally {
        if (manterSessao.current) manterSessao.current = false
        else await signOut(auth).catch(() => {})
      }
    })
  }

  function concluirComGoogle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const dados = new FormData(event.currentTarget)
    setMensagem(null)
    iniciar(async () => {
      const auth = authPortal()
      try {
        let usuario = auth.currentUser ?? (await signInWithPopup(auth, new GoogleAuthProvider())).user
        const registro = await registrarClientePortal(await usuario.getIdToken(), {
          nome: String(dados.get('nome') ?? ''), cpf: String(dados.get('cpf') ?? ''), telefone: String(dados.get('telefone') ?? ''),
        })
        if ('erro' in registro) {
          setMensagem({ erro: true, texto: registro.erro })
          return
        }
        let resultado = await entrarPortal(await usuario.getIdToken())
        if (resultado.erro?.startsWith('Confirme seu e-mail')) {
          // Passou muito tempo desde o login com o Google: confirma de novo.
          usuario = (await signInWithPopup(auth, new GoogleAuthProvider())).user
          resultado = await entrarPortal(await usuario.getIdToken())
        }
        if (resultado.erro) {
          setMensagem({ erro: true, texto: resultado.erro })
          return
        }
        await signOut(auth).catch(() => {})
        if (destinoUrl) window.location.replace(destinoUrl)
        else router.replace('/area-do-cliente')
      } catch (erro) {
        setMensagem({ erro: true, texto: mensagemFirebase(erro) })
      }
    })
  }

  function cancelarComplemento() {
    setCompletar(null)
    setMensagem(null)
    void signOut(authPortal()).catch(() => {})
  }

  function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const submitter = (event.nativeEvent as SubmitEvent).submitter
    autenticar(new FormData(event.currentTarget, submitter))
  }

  function enviarRedefinicao(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMensagem(null)
    iniciar(async () => {
      const resultado = await solicitarRedefinicaoPortal(email)
      if (resultado.erro) {
        setMensagem({ erro: true, texto: resultado.erro })
        return
      }
      setMensagem({ erro: false, texto: 'Se houver uma conta com esse e-mail, você receberá um link para redefinir a senha. Confira também a pasta de spam.' })
    })
  }

  if (completar) {
    return (
      <>
        <p className={styles.instrucao}>Falta só completar seu cadastro com a conta <strong>{completar.email}</strong>. Informe seus dados e já acesse a Área do Cliente e os investimentos.</p>
        <form method="post" onSubmit={concluirComGoogle} className={styles.formulario}>
          <label className={styles.rotulo}>
            Nome completo
            <input name="nome" required minLength={3} maxLength={120} autoComplete="name" defaultValue={completar.nome} placeholder="Ex.: Maria da Silva" className={styles.campo} />
          </label>
          <label className={styles.rotulo}>
            CPF
            <input name="cpf" required inputMode="numeric" maxLength={14} autoComplete="off" placeholder="Ex.: 000.000.000-00" className={styles.campo} />
          </label>
          <label className={styles.rotulo}>
            Telefone com DDD
            <input name="telefone" type="tel" required inputMode="tel" maxLength={16} autoComplete="tel" placeholder="Ex.: (14) 99999-9999" className={styles.campo} />
          </label>
          {mensagem && <p role={mensagem.erro ? 'alert' : 'status'} className={mensagem.erro ? styles.erro : styles.instrucao}>{mensagem.texto}</p>}
          <button type="submit" disabled={pendente} className={styles.botao}>
            {pendente ? 'Aguarde…' : 'Concluir cadastro'}
            <IconArrowRight aria-hidden size={19} />
          </button>
          <button type="button" className={styles.reenviar} disabled={pendente} onClick={cancelarComplemento}>Cancelar</button>
        </form>
      </>
    )
  }

  if (primeiroAcesso) {
    return (
      <PrimeiroAcesso aoVoltar={() => setPrimeiroAcesso(false)} aoEntrar={(emailNovo, senhaNova) => {
        setPrimeiroAcesso(false)
        const dados = new FormData()
        dados.set('email', emailNovo)
        dados.set('senha', senhaNova)
        autenticar(dados)
      }} />
    )
  }

  if (recuperando) {
    return (
      <>
        <p className={styles.instrucao}>Informe o e-mail da sua conta para solicitar a redefinição da senha.</p>
        <form method="post" onSubmit={enviarRedefinicao} className={`${styles.formulario} ${styles.formularioRecuperacao}`}>
          <label className={styles.rotulo}>
            E-mail
            <input type="email" name="email" required autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="voce@exemplo.com" className={styles.campo} />
          </label>
          {mensagem && <p role={mensagem.erro ? 'alert' : 'status'} className={mensagem.erro ? styles.erro : styles.instrucao}>{mensagem.texto}</p>}
          <button type="submit" className={styles.botao} disabled={pendente}>
            {pendente ? 'Enviando…' : 'Enviar link de redefinição'}
            <IconArrowRight aria-hidden size={19} />
          </button>
          <button type="button" className={styles.reenviar} disabled={pendente} onClick={() => {
            setRecuperando(false)
            setMensagem(null)
          }}>Voltar para entrar</button>
        </form>
      </>
    )
  }

  return (
    <>
      <div className={styles.abas} role="group" aria-label="Opções de acesso">
        <button type="button" disabled={pendente} aria-pressed={!cadastro} onClick={() => trocarModo('entrar')}>Entrar</button>
        <button type="button" disabled={pendente} aria-pressed={cadastro} onClick={() => trocarModo('cadastro')}>Cadastro</button>
      </div>
      <p className={styles.instrucao}>
        {indicado
          ? 'Você foi indicado por um cliente Liberty. Crie sua conta, confirme o e-mail e entre para concluir.'
          : cadastro ? 'Crie sua conta em um minuto: informe seus dados, confirme o e-mail e já acesse a Área do Cliente e os investimentos.' : 'Entre com seu CPF e senha, com seu e-mail ou com sua conta Google.'}
      </p>
      {!cadastro && (
        <>
          <button className={styles.google} type="button" disabled={pendente} onClick={() => autenticar()}>
            <GoogleIcon size={19} />
            Entrar com Google
          </button>
          <div className={styles.divisor}>ou</div>
        </>
      )}
      <form key={modo} ref={formulario} method="post" onSubmit={enviar} className={styles.formulario}>
        {cadastro && (
          <>
            <label className={styles.rotulo}>
              Nome completo
              <input name="nome" required minLength={3} maxLength={120} autoComplete="name" placeholder="Ex.: Maria da Silva" className={styles.campo} />
            </label>
            <label className={styles.rotulo}>
              CPF
              <input name="cpf" required inputMode="numeric" maxLength={14} autoComplete="off" placeholder="Ex.: 000.000.000-00" className={styles.campo} />
            </label>
            <label className={styles.rotulo}>
              Telefone com DDD
              <input name="telefone" type="tel" required inputMode="tel" maxLength={16} autoComplete="tel" placeholder="Ex.: (14) 99999-9999" className={styles.campo} />
            </label>
          </>
        )}
        <label className={styles.rotulo}>
          {cadastro ? 'E-mail' : 'CPF ou e-mail'}
          <span className={styles.campoEmail}>
            {cadastro ? <IconMail aria-hidden size={20} stroke={1.7} /> : <IconId aria-hidden size={20} stroke={1.7} />}
            <input name="email" type={cadastro ? 'email' : 'text'} required value={email}
              // Só números/pontuação = CPF ou CNPJ: formata enquanto digita. Com letra ou @, é e-mail.
              onChange={(event) => setEmail(!cadastro && /^[\d.\-/\s]+$/.test(event.target.value) ? maskCPFCNPJ(event.target.value) : event.target.value)}
              autoComplete={cadastro ? 'email' : 'username'} inputMode={cadastro ? 'email' : 'text'} maxLength={254}
              placeholder={cadastro ? 'voce@exemplo.com' : 'Ex.: 000.000.000-00 ou voce@exemplo.com'} className={styles.campo} />
          </span>
        </label>
        <label className={styles.rotulo} htmlFor="senha-portal">Senha</label>
        <div className={`${styles.campoEmail} ${styles.campoSenha}`}>
          <IconLock aria-hidden size={20} stroke={1.7} />
          <input id="senha-portal" name="senha" type={mostrarSenha ? 'text' : 'password'} required minLength={cadastro ? 6 : undefined} autoComplete={cadastro ? 'new-password' : 'current-password'} placeholder={cadastro ? 'Crie uma senha' : 'Digite sua senha'} className={styles.campo} />
          <button type="button" className={styles.mostrarSenha} onClick={() => setMostrarSenha(!mostrarSenha)} aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}>
            {mostrarSenha ? <IconEyeOff aria-hidden size={19} /> : <IconEye aria-hidden size={19} />}
          </button>
        </div>
        {!cadastro && (
          <button type="button" className={styles.reenviar} disabled={pendente} onClick={() => {
            setRecuperando(true)
            if (!email.includes('@')) setEmail('')
            setMostrarSenha(false)
            setMensagem(null)
          }}>Esqueci minha senha</button>
        )}
        {!cadastro && (
          <button type="button" className={styles.reenviar} disabled={pendente} onClick={() => {
            setPrimeiroAcesso(true)
            setMostrarSenha(false)
            setMensagem(null)
          }}>Primeiro acesso? Entre com CPF e celular</button>
        )}
        {cadastro && (
          <label className={styles.rotulo}>
            Confirmar senha
            <input name="confirmacao" type="password" required minLength={6} autoComplete="new-password" placeholder="Digite a senha novamente" className={styles.campo} />
          </label>
        )}
        {mensagem && <p role={mensagem.erro ? 'alert' : 'status'} className={mensagem.erro ? styles.erro : styles.instrucao}>{mensagem.texto}</p>}
        <button type="submit" disabled={pendente} className={styles.botao}>
          {pendente ? 'Aguarde…' : cadastro ? 'Criar conta' : 'Entrar'}
          {cadastro && <IconArrowRight aria-hidden size={19} />}
        </button>
        {cadastro && (
          <>
            <div className={styles.divisor}>ou</div>
            <button className={styles.google} type="button" disabled={pendente} onClick={() => {
              // Cadastro com Google: o e-mail vem da conta Google; nome, CPF e celular vêm dos campos acima.
              const dados = new FormData(formulario.current ?? undefined)
              const pessoa = { nome: String(dados.get('nome') ?? '').trim(), cpf: String(dados.get('cpf') ?? '').trim(), telefone: String(dados.get('telefone') ?? '').trim() }
              if (!pessoa.nome || !pessoa.cpf || !pessoa.telefone) {
                setMensagem({ erro: true, texto: 'Preencha nome, CPF e celular antes de cadastrar com o Google.' })
                return
              }
              autenticar(undefined, pessoa)
            }}>
              <GoogleIcon size={19} />
              Cadastrar com Google
            </button>
          </>
        )}
        {!cadastro && mensagem?.erro && mensagem.texto.startsWith('Confirme seu e-mail') && (
          <button className={styles.reenviar} type="submit" name="reenviar" value="1" disabled={pendente}>Reenviar link de confirmação</button>
        )}
      </form>
    </>
  )
}
