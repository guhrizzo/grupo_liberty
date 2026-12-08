import 'server-only'
import { enfileirarNotificacao } from '@/utils/notificacoes/fila'
import { dataBr, moedaBr } from '@/utils/notificacoes/modelo'

const base = (documento: string) => ({ documento, modulo: 'indicacoes' as const })
const botao = { texto: 'Ver minhas indicações', caminho: '/area-do-cliente/indicacoes' }
const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] || 'A pessoa indicada'

export const avisarIndicacaoRegistrada = (indicacaoId: string, indicador: string, nomeIndicado: string) =>
  enfileirarNotificacao(`ind-cad-${indicacaoId}`, {
    ...base(indicador), assunto: 'Você indicou uma pessoa | Liberty Car', titulo: 'Indicação registrada',
    paragrafos: [
      `${primeiroNome(nomeIndicado)} se cadastrou pelo seu link de indicação.`,
      'Assim que a pessoa confirmar o e-mail e acessar a Área do Cliente, a indicação é convertida e a recompensa é calculada.',
    ], botao,
  })

export const avisarIndicacaoConvertida = (indicacaoId: string, indicador: string, valor: number, ordem: number) =>
  enfileirarNotificacao(`ind-conv-${indicacaoId}`, {
    ...base(indicador), assunto: 'Sua indicação foi convertida | Liberty Car', titulo: 'Indicação convertida',
    paragrafos: [
      `Sua ${ordem}ª indicação foi convertida e gerou uma recompensa de ${moedaBr(valor)}.`,
      'A equipe da Liberty confere e libera o pagamento. Você será avisado a cada etapa.',
    ], botao,
  })

export const avisarIndicacaoRecusada = (indicacaoId: string, indicador: string) =>
  enfileirarNotificacao(`ind-rec-${indicacaoId}`, {
    ...base(indicador), assunto: 'Atualização da sua indicação | Liberty Car', titulo: 'Indicação não aprovada',
    paragrafos: ['Uma das suas indicações não foi aprovada após a análise da Liberty. Se tiver dúvidas, fale com a nossa equipe.'], botao,
  })

export const avisarRecompensaLiberada = (recompensaId: string, indicador: string, valor: number) =>
  enfileirarNotificacao(`ind-lib-${recompensaId}`, {
    ...base(indicador), assunto: 'Recompensa liberada | Liberty Car', titulo: 'Recompensa liberada',
    paragrafos: [`Sua recompensa de ${moedaBr(valor)} foi liberada para pagamento. A equipe fará o pagamento e você receberá a confirmação.`], botao,
  })

export const avisarRecompensaPaga = (recompensaId: string, indicador: string, valor: number, pagaEm: string) =>
  enfileirarNotificacao(`ind-pago-${recompensaId}`, {
    ...base(indicador), assunto: 'Recompensa paga | Liberty Car', titulo: 'Pagamento confirmado',
    paragrafos: [`Pagamos a sua recompensa de ${moedaBr(valor)} em ${dataBr(pagaEm)}. Obrigado por indicar a Liberty!`], botao,
  })

/** Pós-venda: convite para indicar, quando a operação do cliente é concluída. */
export const convidarParaIndicar = (chave: string, documento: string) =>
  enfileirarNotificacao(`ind-convite-${chave}`, {
    ...base(documento), assunto: 'Indique a Liberty e receba uma recompensa', titulo: 'Obrigado por confiar na Liberty!',
    paragrafos: [
      'Você conhece alguém que também tenha um veículo financiado? Indique para nós e receba uma recompensa quando a operação for concluída.',
      'Acesse sua Área do Cliente e compartilhe seu link exclusivo!',
    ],
    botao: { texto: 'Pegar meu link de indicação', caminho: '/area-do-cliente/indicacoes' },
  })
