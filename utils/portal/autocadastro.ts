import 'server-only'
import { adminAuth, adminDb } from '@/utils/firebase/admin'
import { validarCPF } from '@/utils/validadorCpf'
import { rateLimit } from '@/utils/rate-limit'
import { chaveHash, chavesPortal, clientesPortal, tokenPortal } from './acesso'
import { normalizarDocumento } from './documento'
import { normalizarEmail } from './modelo'

export type DadosAutocadastro = { idToken: string; nome: string; cpf: string; telefone: string }

/**
 * Cadastro aberto: qualquer pessoa cria a própria conta (nome, CPF, celular, e-mail e senha) e já acessa o portal.
 * Recusa CPF ou e-mail que já tenham cadastro, para ninguém assumir a conta de um cliente existente.
 * Investimentos é aberto a todo cliente logado (ver MODULOS_ABERTOS), então não há módulo a liberar.
 */
export async function autocadastrarCliente(dados: DadosAutocadastro): Promise<{ erro: string } | { sucesso: true }> {
  const nome = dados.nome.trim().replace(/\s+/g, ' ')
  const cpf = normalizarDocumento(dados.cpf)
  const telefone = dados.telefone.replace(/\D/g, '')
  if (nome.length < 3 || nome.length > 120) return { erro: 'Informe seu nome completo.' }
  if (cpf.length !== 11 || !validarCPF(cpf)) return { erro: 'Informe um CPF válido.' }
  if (!/^\d{10,11}$/.test(telefone)) return { erro: 'Informe um telefone com DDD.' }

  const identidade = await adminAuth.verifyIdToken(dados.idToken).catch(() => null)
  const provedor = identidade?.firebase.sign_in_provider
  const email = normalizarEmail(identidade?.email)
  if (!identidade || !email || (provedor !== 'password' && provedor !== 'google.com')) {
    return { erro: 'Não foi possível validar o seu cadastro. Tente novamente.' }
  }
  if (!rateLimit(`autocadastro:${chaveHash(email)}`, 5, 15 * 60 * 1000).allowed) {
    return { erro: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' }
  }

  const clienteRef = clientesPortal().doc(cpf)
  const acessoRef = chavesPortal().doc(chaveHash(email))
  return adminDb.runTransaction(async (tx) => {
    const [cliente, acesso] = await tx.getAll(clienteRef, acessoRef)
    if (cliente.exists || acesso.exists) {
      return { erro: 'Este CPF ou e-mail já tem cadastro. Entre com o seu acesso ou use "Primeiro acesso".' }
    }
    const versao = tokenPortal()
    tx.create(acessoRef, { documento: cpf, versao })
    tx.create(clienteRef, {
      contratante: { nome, cpf, email, telefone },
      portal: { email, ativo: true, versao, modulos: [], origem: 'autocadastro', atualizadoEm: new Date().toISOString() },
    })
    return { sucesso: true as const }
  })
}
