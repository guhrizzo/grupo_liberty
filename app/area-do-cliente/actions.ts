'use server'

import { autocadastrarCliente } from '@/utils/portal/autocadastro'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { normalizarDocumento } from '@/utils/portal/documento'
import { enviarRedefinicaoPortal } from '@/utils/email/send-redefinicao-portal'
import { atalhosPortal, idsMenuPortal, modulosPortal, normalizarEmail } from '@/utils/portal/modelo'
import { rateLimit } from '@/utils/rate-limit'
import { adminAuth, adminDb } from '@/utils/firebase/admin'
import { mesmoTelefone, normalizarTelefone, telefoneE164 } from '@/utils/portal/telefone'
import { telefonesDosVeiculos } from '@/utils/veiculos/documentos-cliente'
import { titularComTelefone } from '@/utils/portal/primeiro-acesso'
import { converterPorLogin, registrarIndicado, type ResultadoRegistro } from '@/utils/indicacoes/servidor'
import { chaveHash, chavesPortal, clienteAutenticado, clientesPortal, encerrarSessaoPortal, iniciarSessaoPortal, tokenPortal, type CadastroPortal } from '@/utils/portal/acesso'

export async function entrarPortal(idToken: string) {
  if (typeof idToken !== 'string' || !idToken || idToken.length > 8192) {
    return { erro: 'Não foi possível validar a autenticação. Entre novamente.' }
  }

  try {
    const resultado = await iniciarSessaoPortal(idToken)
    if (resultado === 'identidade-invalida') {
      return { erro: 'Confirme seu e-mail e entre novamente.' }
    }
    if (resultado === 'sem-cadastro') {
      return { erro: 'Este e-mail ainda não tem acesso liberado. Fale com a equipe Liberty para vincular sua conta ao cadastro.', semCadastro: true as const }
    }
    // Primeiro acesso de uma pessoa indicada: converte a indicação (não bloqueia o login se falhar).
    await converterPorLogin(idToken)
    return { sucesso: true }
  } catch {
    return { erro: 'Não foi possível iniciar a sessão. Tente novamente.' }
  }
}

export async function registrarIndicadoPortal(
  idToken: string,
  codigo: string,
  dados: { nome: string; cpf: string; telefone: string },
): Promise<ResultadoRegistro> {
  if (typeof idToken !== 'string' || !idToken || idToken.length > 8192 || typeof codigo !== 'string' ||
    !dados || typeof dados.nome !== 'string' || typeof dados.cpf !== 'string' || typeof dados.telefone !== 'string') {
    return { erro: 'Confira os dados informados.' }
  }
  try {
    return await registrarIndicado({ idToken, codigo, nome: dados.nome, cpf: dados.cpf, telefone: dados.telefone })
  } catch {
    return { erro: 'Não foi possível concluir o cadastro. Tente novamente.' }
  }
}

export async function registrarClientePortal(idToken: string, dados: { nome: string; cpf: string; telefone: string }) {
  if (typeof idToken !== 'string' || !idToken || idToken.length > 8192 || !dados ||
    typeof dados.nome !== 'string' || typeof dados.cpf !== 'string' || typeof dados.telefone !== 'string') {
    return { erro: 'Confira os dados informados.' }
  }
  try {
    return await autocadastrarCliente({ idToken, ...dados })
  } catch {
    return { erro: 'Não foi possível concluir o cadastro. Tente novamente.' }
  }
}

export async function sairPortal() {
  await encerrarSessaoPortal()
  redirect('/area-do-cliente/entrar')
}

export async function solicitarRedefinicaoPortal(valor: string) {
  const email = normalizarEmail(valor)
  if (!email) return { erro: 'Informe um e-mail válido.' }

  const limite = rateLimit(`redefinicao-portal:${chaveHash(email)}`, 3, 15 * 60 * 1000)
  if (!limite.allowed) return { sucesso: true }

  try {
    await enviarRedefinicaoPortal(email)
    return { sucesso: true }
  } catch {
    console.error('[portal] Falha ao processar uma solicitação de redefinição.')
    return { erro: 'Não foi possível solicitar a redefinição. Tente novamente em instantes.' }
  }
}

export async function salvarOrdemMenuPortal(ordem: string[]) {
  const cliente = await clienteAutenticado()
  if (!cliente) return { erro: 'Entre novamente para atualizar o menu.' }
  if (!Array.isArray(ordem) || ordem.length > atalhosPortal.length + modulosPortal.length) return { erro: 'A ordem do menu é inválida.' }

  try {
    return await adminDb.runTransaction(async (tx) => {
      const ref = clientesPortal().doc(cliente.documento)
      const cadastro = (await tx.get(ref)).get('portal') as CadastroPortal | undefined
      if (!cadastro?.ativo || cadastro.versao !== cliente.cadastro.versao) {
        return { erro: 'Entre novamente para atualizar o menu.' }
      }

      const permitidos = idsMenuPortal(cadastro.modulos)
      if (new Set(ordem).size !== ordem.length || ordem.some((id) => !permitidos.includes(id))) {
        return { erro: 'A ordem do menu é inválida.' }
      }

      tx.update(ref, { 'portal.ordemMenu': ordem })
      return { sucesso: true }
    })
  } catch {
    return { erro: 'Não foi possível salvar a ordem do menu.' }
  }
}

const erroLoginDocumento = 'CPF ou senha incorretos, ou acesso ainda não liberado. Se for o primeiro acesso, use a aba Cadastro com o e-mail informado à Liberty.'

/**
 * Entrada com CPF/CNPJ e senha. O e-mail do cadastro nunca vai para o navegador:
 * o servidor descobre o e-mail pelo documento, confere a senha no Firebase e abre a sessão.
 * Toda falha devolve a mesma mensagem, para ninguém descobrir quais documentos têm cadastro.
 */
export async function entrarPortalComDocumento(valor: string, senha: string) {
  const documento = normalizarDocumento(valor)
  if (!documento || typeof senha !== 'string' || !senha || senha.length > 256) return { erro: erroLoginDocumento }

  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() || 'sem-ip'
  if (!rateLimit(`login-doc:${chaveHash(documento)}`, 8, 15 * 60 * 1000).allowed ||
    !rateLimit(`login-ip:${chaveHash(ip)}`, 30, 15 * 60 * 1000).allowed) {
    return { erro: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' }
  }

  try {
    const cadastro = (await clientesPortal().doc(documento).get()).get('portal') as CadastroPortal | undefined
    if (!cadastro?.ativo || !cadastro.email) return { erro: erroLoginDocumento }

    const emulador = process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_LIBERTY_PORTAL_EMULATOR === '1'
    const base = emulador ? 'http://127.0.0.1:9099/identitytoolkit.googleapis.com' : 'https://identitytoolkit.googleapis.com'
    const resposta = await fetch(`${base}/v1/accounts:signInWithPassword?key=${encodeURIComponent(process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? '')}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cadastro.email, password: senha, returnSecureToken: true }),
      cache: 'no-store',
    })
    if (!resposta.ok) return { erro: erroLoginDocumento }
    const { idToken } = (await resposta.json()) as { idToken?: string }
    if (!idToken) return { erro: erroLoginDocumento }

    const resultado = await iniciarSessaoPortal(idToken)
    if (resultado === 'identidade-invalida') return { erro: 'Falta confirmar o e-mail do cadastro. Use o link que enviamos ou entre uma vez com o e-mail para pedir um novo.' }
    if (resultado === 'sem-cadastro') return { erro: erroLoginDocumento }
    await converterPorLogin(idToken)
    return { sucesso: true }
  } catch {
    return { erro: 'Não foi possível iniciar a sessão. Tente novamente.' }
  }
}

const erroPrimeiroAcesso = 'Não encontramos um cadastro com esse CPF e celular. Confira os dados ou fale com a equipe Liberty.'
const jaTemAcesso = 'Este cadastro já tem acesso criado. Entre com o e-mail e a senha ou use “Esqueci minha senha”.'

async function contaExiste(email: string) {
  try {
    await adminAuth.getUserByEmail(email)
    return true
  } catch (erro) {
    if ((erro as { code?: string }).code === 'auth/user-not-found') return false
    throw erro
  }
}

async function limitePrimeiroAcesso(documento: string, tentativas: number) {
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() || 'sem-ip'
  return rateLimit(`primeiro-acesso-doc:${chaveHash(documento)}`, tentativas, 15 * 60 * 1000).allowed &&
    rateLimit(`primeiro-acesso-ip:${chaveHash(ip)}`, tentativas * 4, 15 * 60 * 1000).allowed
}

/**
 * Passo 1 do primeiro acesso: confere se o CPF e o celular batem com o cadastro da Liberty antes de gastar um SMS.
 * Não revela nenhum dado do cadastro; só devolve o número no formato internacional que a própria pessoa digitou.
 */
export async function verificarPrimeiroAcesso(valorDocumento: string, valorTelefone: string) {
  const documento = normalizarDocumento(valorDocumento)
  const telefone = normalizarTelefone(valorTelefone)
  if (!documento || !telefone) return { erro: 'Informe um CPF e um celular com DDD válidos.' }
  if (!(await limitePrimeiroAcesso(documento, 10))) return { erro: 'Muitas tentativas de primeiro acesso para este CPF. Aguarde 15 minutos e tente novamente.' }

  try {
    const titular = await titularComTelefone(documento, telefone)
    if (!titular?.portal) return { erro: erroPrimeiroAcesso }
    if (await contaExiste(titular.portal.email)) return { erro: jaTemAcesso }
    return { sucesso: true as const, telefone: telefoneE164(telefone) }
  } catch {
    return { erro: 'Não foi possível verificar agora. Tente novamente.' }
  }
}

/**
 * Passo final: o código SMS já foi confirmado no Firebase (idToken do celular). O servidor confere de novo que o celular
 * é do titular, cria o acesso com o e-mail e a senha escolhidos e liga esse e-mail ao cadastro.
 */
export async function concluirPrimeiroAcesso(idToken: string, valorDocumento: string, valorEmail: string, senha: string) {
  const documento = normalizarDocumento(valorDocumento)
  const email = normalizarEmail(valorEmail)
  if (typeof idToken !== 'string' || !idToken || idToken.length > 8192 || !documento || !email) return { erro: 'Confira os dados informados.' }
  if (typeof senha !== 'string' || senha.length < 8 || senha.length > 128) return { erro: 'A senha precisa ter de 8 a 128 caracteres.' }
  if (!(await limitePrimeiroAcesso(documento, 10))) return { erro: 'Muitas tentativas de primeiro acesso para este CPF. Aguarde 15 minutos e tente novamente.' }

  let criado: string | null = null
  try {
    const identidade = await adminAuth.verifyIdToken(idToken, true)
    if (identidade.firebase.sign_in_provider !== 'phone' || Date.now() / 1000 - identidade.auth_time > 10 * 60) {
      return { erro: 'O código expirou. Volte e peça um novo SMS.' }
    }
    const titular = await titularComTelefone(documento, identidade.phone_number)
    if (!titular?.portal) return { erro: erroPrimeiroAcesso }
    const anterior = titular.portal.email
    if (anterior && anterior !== email && await contaExiste(anterior)) return { erro: jaTemAcesso }

    try {
      criado = (await adminAuth.createUser({ email, password: senha, emailVerified: true })).uid
    } catch (erro) {
      const codigo = (erro as { code?: string }).code
      if (codigo === 'auth/email-already-exists') return { erro: 'Este e-mail já tem uma conta. Entre com ele ou use “Esqueci minha senha”.' }
      if (codigo === 'auth/invalid-password' || codigo === 'auth/weak-password') return { erro: 'A senha não atende aos requisitos de segurança. Escolha uma senha mais forte.' }
      throw erro
    }

    const clienteRef = clientesPortal().doc(documento)
    const acessoRef = chavesPortal().doc(chaveHash(email))
    const salvo = await adminDb.runTransaction(async (tx) => {
      const [cliente, acesso] = await tx.getAll(clienteRef, acessoRef)
      const portal = cliente.get('portal') as CadastroPortal | undefined
      if (!portal?.ativo || (acesso.exists && acesso.get('documento') !== documento)) return false
      const versao = tokenPortal()
      if (portal.email !== email) tx.delete(chavesPortal().doc(chaveHash(portal.email)))
      tx.set(acessoRef, { documento, versao })
      tx.update(clienteRef, { 'portal.email': email, 'portal.versao': versao, 'portal.atualizadoEm': new Date().toISOString(), 'portal.primeiroAcessoEm': new Date().toISOString() })
      return true
    })
    if (!salvo) {
      await adminAuth.deleteUser(criado).catch(() => {})
      criado = null
      return { erro: 'Este e-mail já está vinculado a outro cadastro. Use outro e-mail ou fale com a equipe Liberty.' }
    }
    criado = null
    // A conta de celular só serve para provar a posse do número; sai do Firebase quando o acesso é criado.
    await adminAuth.deleteUser(identidade.uid).catch(() => {})
    return { sucesso: true as const }
  } catch {
    if (criado) await adminAuth.deleteUser(criado).catch(() => {})
    return { erro: 'Não foi possível concluir o primeiro acesso. Tente novamente.' }
  }
}

/** Passo 1 da confirmação do celular (contrato e CRLV): o número digitado precisa ser o que a equipe cadastrou no veículo. */
export async function verificarCelularDocumentos(valorTelefone: string) {
  const cliente = await clienteAutenticado()
  const telefone = normalizarTelefone(valorTelefone)
  if (!cliente || !telefone) return { erro: 'Informe um celular com DDD válido.' }
  if (!(await limitePrimeiroAcesso(cliente.documento, 5))) return { erro: 'Muitas tentativas. Aguarde 15 minutos e tente novamente.' }
  const telefones = await telefonesDosVeiculos(cliente.documento).catch(() => [])
  if (!telefones.some((t) => mesmoTelefone(t, telefone))) {
    return { erro: 'Esse celular não é o que a Liberty tem no seu cadastro. Confira o número ou fale com a equipe.' }
  }
  return { sucesso: true as const, telefone: telefoneE164(telefone) }
}

/** Passo final: o código SMS já foi confirmado no Firebase; o servidor confere o número de novo e marca a conta como conferida. */
export async function confirmarCelularDocumentos(idToken: string) {
  const cliente = await clienteAutenticado()
  if (!cliente || typeof idToken !== 'string' || !idToken || idToken.length > 8192) return { erro: 'Não foi possível confirmar. Tente novamente.' }
  if (!(await limitePrimeiroAcesso(cliente.documento, 10))) return { erro: 'Muitas tentativas. Aguarde 15 minutos e tente novamente.' }
  try {
    const identidade = await adminAuth.verifyIdToken(idToken, true)
    if (identidade.firebase.sign_in_provider !== 'phone' || Date.now() / 1000 - identidade.auth_time > 10 * 60) {
      return { erro: 'O código expirou. Peça um novo SMS.' }
    }
    const telefones = await telefonesDosVeiculos(cliente.documento)
    if (!telefones.some((t) => mesmoTelefone(t, identidade.phone_number))) return { erro: 'Esse celular não é o que a Liberty tem no seu cadastro.' }
    await clientesPortal().doc(cliente.documento).update({ 'portal.celularConfirmadoEm': new Date().toISOString() })
    // A conta de celular só serve para provar a posse do número.
    await adminAuth.deleteUser(identidade.uid).catch(() => {})
    return { sucesso: true as const }
  } catch {
    return { erro: 'Não foi possível confirmar agora. Tente novamente.' }
  }
}
