export const modulosPortal = [
  { id: 'quitacao', nome: 'Quitação', descricao: 'Acompanhe o andamento da quitação do seu veículo.' },
  { id: 'posVenda', nome: 'Pacotes e serviços', descricao: 'Acompanhe os atendimentos relacionados ao seu veículo.' },
  { id: 'investimentos', nome: 'Investimentos', descricao: 'Acompanhe suas operações de investimento.' },
  { id: 'indicacoes', nome: 'Indique e ganhe', descricao: 'Indique pessoas e acompanhe suas recompensas.' },
] as const

export interface PerfilPortal {
  nome: string
  telefone: string
  cidade: string
  uf: string
  cpfResponsavel: string
}

export type ModuloPortal = (typeof modulosPortal)[number]['id']

export function normalizarEmail(value: unknown) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : ''
}

export const atalhosPortal = [
  { id: 'inicio-portal', nome: 'Visão geral' },
  { id: 'veiculos-portal', nome: 'Meus veículos' },
  { id: 'registros-portal', nome: 'Contratos e operações' },
  { id: 'anunciar-portal', nome: 'Anunciar meu veículo' },
  { id: 'perfil-portal', nome: 'Meu perfil' },
] as const

/** Módulos abertos a qualquer cliente logado, sem precisar liberar no cadastro. */
export const MODULOS_ABERTOS: readonly ModuloPortal[] = ['investimentos', 'posVenda']
/** Módulos que vêm do que o cliente contratou (ver modulosEfetivos), nunca de liberação manual. */
export const MODULOS_POR_CONTRATO: readonly ModuloPortal[] = ['quitacao']

export const modulosDoCliente = (modulos: ModuloPortal[]): ModuloPortal[] =>
  [...new Set([...modulos, ...MODULOS_ABERTOS])].filter((id) => !MODULOS_POR_CONTRATO.includes(id))

export function idsMenuPortal(modulos: ModuloPortal[]) {
  modulos = [...modulosDoCliente(modulos), ...MODULOS_POR_CONTRATO]
  return [
    ...atalhosPortal.map(({ id }) => id),
    ...modulosPortal.filter(({ id }) => modulos.includes(id)).map(({ id }) => `modulo-${id}`),
  ]
}

/** Conta cujo dono já foi conferido: criada pela equipe, primeiro acesso por SMS ou celular confirmado. Autocadastro puro não é. */
export const contaConfiavel = (cadastro: { origem?: string; primeiroAcessoEm?: string; celularConfirmadoEm?: string }) =>
  cadastro.origem !== 'autocadastro' || !!cadastro.primeiroAcessoEm || !!cadastro.celularConfirmadoEm
