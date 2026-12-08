import type { DadosAcompanhamento } from './acompanhamento'

/** Dados fictícios só para a pré-visualização dos pacotes. Nunca são gravados nem vêm de um cliente real. */
const diasAtras = (dias: number, hora = 10) => {
  const d = new Date()
  d.setDate(d.getDate() - dias)
  d.setUTCHours(hora + 3, 0, 0, 0)
  return d.toISOString()
}
const dia = (dias: number) => diasAtras(dias).slice(0, 10)
const emDias = (dias: number) => dia(-dias)

export function demonstracaoSeguranca(): Pick<DadosAcompanhamento, 'monitoramento'> & { movimentacoes: (Omit<DadosAcompanhamento['movimentacoes'][number], 'anexo'> & { anexo: null })[] } {
  const base = { responsavel: 'Equipe jurídica Liberty', anexo: null, revisoes: [] as { em: string; por: string }[] }
  return {
    monitoramento: {
      risco: 'medio',
      justificativa: 'Foi identificada uma nova movimentação processual. Nossa equipe jurídica está analisando e acompanhando de perto.',
      situacao: 'Monitoramento diário ativo',
      ultimaConsulta: diasAtras(0, 8), proximaVerificacao: emDias(1), atualizadoEm: diasAtras(0, 8), atualizadoPor: 'Equipe Liberty',
    },
    movimentacoes: [
      { ...base, id: 'd1', tipo: 'processo', texto: 'Foi identificada uma nova movimentação no processo relacionado ao veículo. A equipe jurídica já está analisando o conteúdo da decisão.', em: diasAtras(0, 8),
        fonte: 'Tribunal de Justiça (consulta processual)', relevancia: 'media', nivel: 'atencao', status: 'Em análise', providencia: 'Ocorrência encaminhada para análise jurídica.' },
      { ...base, id: 'd2', tipo: 'consulta', texto: 'Consulta diária realizada em processos, mandados e restrições ligados ao veículo. Nada novo além do item acima.', em: diasAtras(1, 8),
        fonte: 'Consulta processual e RENAJUD', relevancia: 'baixa', nivel: 'informativo', status: 'Concluída', providencia: '' },
      { ...base, id: 'd4', tipo: 'baixa', texto: 'A restrição foi baixada e o processo encerrado.', em: diasAtras(6, 15),
        fonte: 'Tribunal de Justiça', relevancia: 'media', nivel: 'informativo', status: 'Encerrada', providencia: 'Nenhuma ação adicional necessária.' },
      { ...base, id: 'd3', tipo: 'restricao', texto: 'Restrição judicial (RENAJUD) identificada e analisada pela equipe.', em: diasAtras(9, 9),
        fonte: 'RENAJUD', relevancia: 'alta', nivel: 'critico', status: 'Resolvida', providencia: 'Petição protocolada e restrição baixada pela equipe jurídica.',
        revisoes: [{ em: diasAtras(6, 15), por: 'Equipe jurídica Liberty' }] },
    ],
  }
}

export function demonstracaoQuitacao(): Pick<DadosAcompanhamento, 'quitacao' | 'negociacoes'> {
  const n = (id: string, atras: number, valorCentavos: number, validadeEm: number, obs: string) => ({
    id, data: dia(atras), valorCentavos, instituicao: 'Banco Exemplo S.A.', validade: emDias(validadeEm), responsavel: 'Equipe Liberty',
    observacoes: obs, anexo: null, registradoEm: diasAtras(atras),
  })
  return {
    negociacoes: [
      n('q4', 0, 1_280_000, 15, 'Nova redução conseguida após mais uma rodada de negociação.'),
      n('q3', 28, 1_480_000, -10, 'Banco aceitou reduzir os encargos.'),
      n('q2', 60, 1_650_000, -40, 'Segunda proposta, já com desconto sobre os juros.'),
      n('q1', 94, 1_800_000, -70, 'Primeira proposta apresentada pelo banco.'),
    ],
    quitacao: {
      valorInicialCentavos: 1_800_000,
      instituicao: 'Banco Exemplo S.A.',
      avaliacao: {
        nivel: 'bom',
        justificativa: 'O valor caiu quase 30% desde a primeira proposta e está dentro da faixa que a equipe considera vantajosa.',
        observacao: 'Conseguimos uma nova redução no valor da quitação. Pelo histórico, esta é uma ótima oportunidade para quitar.',
        atualizadoEm: diasAtras(0), atualizadoPor: 'Equipe Liberty',
      },
      projecao: {
        minCentavos: 1_100_000, maxCentavos: 1_250_000, periodo: 'Próximos 60 dias',
        comentario: 'Pelo histórico das últimas propostas, o banco tem sinalizado novas reduções.', atualizadoEm: diasAtras(0), atualizadoPor: 'Equipe Liberty',
      },
    },
  }
}
