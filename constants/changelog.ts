// "O que há de novo" — changelog interno do dashboard.
//
// Para registrar uma novidade: adicione uma entrada NO TOPO do array `CHANGELOG`,
// no mesmo commit da mudança que ela descreve. A ordem decrescente (mais recente
// primeiro) é assumida por `entriesSince` e pela página /dashboard/novidades.
//
// NUNCA renomeie nem remova o `id` de uma entrada já publicada — é a chave usada
// no `localStorage` de cada usuário para saber o que ele já viu.

export type ChangelogTag = 'novo' | 'melhoria' | 'correcao'

export interface ChangelogEntry {
  /** Estável e ordenável. Convenção: "YYYY-MM-DD-slug". Nunca reutilizar/renomear. */
  id: string
  /** "YYYY-MM-DD" — exibido ao usuário. */
  date: string
  /** Título curto da novidade. */
  title: string
  tag: ChangelogTag
  /** O que mudou, em bullets curtos. */
  items: string[]
}

/** Mais recente primeiro. Adicione novas entradas SEMPRE no topo do array. */
export const CHANGELOG: ChangelogEntry[] = [
  {
    id: '2026-12-11-nomes-em-maiusculas',
    date: '2026-12-11',
    title: 'Nomes em letras maiúsculas no cadastro de veículos',
    tag: 'melhoria',
    items: [
      'Marca, modelo, nome do comprador, nome do vendedor e nome do proprietário registrado agora são digitados e salvos em MAIÚSCULAS.',
      'Veículos já cadastrados passam a aparecer em maiúsculas ao abrir para editar e ficam assim ao salvar.',
    ],
  },
  {
    id: '2026-12-09-logo-404-escuro',
    date: '2026-12-09',
    title: 'Logo branco na página de erro 404 no tema escuro',
    tag: 'melhoria',
    items: ['A página "Esse veículo deu carona pra fora do nosso estoque" agora mostra o logo branco no tema escuro.'],
  },
  {
    id: '2026-12-09-fotos-veiculo-envio-menor',
    date: '2026-12-09',
    title: 'Envio de fotos do veículo mais leve e confiável',
    tag: 'correcao',
    items: [
      'Ao salvar um veículo, as fotos agora são reduzidas no próprio aparelho e enviadas uma por vez, com o andamento no botão. Antes, várias fotos de celular juntas passavam do limite do servidor e não salvavam.',
      'Se uma foto falhar, o erro aparece também em um aviso, com o nome da foto.',
    ],
  },
  {
    id: '2026-12-09-fotos-veiculo-celular',
    date: '2026-12-09',
    title: 'Editar a ordem das fotos do veículo no celular',
    tag: 'melhoria',
    items: [
      'No Editar veículo, cada foto ganhou setas para mover para antes ou depois e uma estrela para tornar a foto a capa, porque arrastar não funciona no toque do celular.',
    ],
  },
  {
    id: '2026-12-09-checkout-transparente-mercado-pago',
    date: '2026-12-09',
    title: 'Checkout dentro do site para os pacotes',
    tag: 'novo',
    items: [
      'Ao contratar um pacote, o cliente paga sem sair da Área do Cliente: Pix (QR Code e copia e cola), cartão de crédito (com parcelas no pagamento à vista) e boleto.',
      'A assinatura mensal é paga com cartão, e a tela confirma o pagamento sozinha assim que o Mercado Pago aprova.',
      'Visual em dois painéis (resumo do pedido e pagamento), com as bandeiras aceitas (Visa, Mastercard, Elo e American Express) e exemplos nos campos do cartão.',
      'Enquanto a chave pública do Mercado Pago não estiver configurada, o botão continua levando ao link de pagamento do Mercado Pago.',
      'Na Visão geral, os cards Seus veículos e Contratos e operações ficaram sem o ícone no título.',
    ],
  },
  {
    id: '2026-12-09-modulos-largura-visao-geral',
    date: '2026-12-09',
    title: 'Cards de módulos com a mesma largura dos de cima',
    tag: 'correcao',
    items: [
      'Na Visão geral, quando o cliente tem 2 módulos (por exemplo sem Quitação), os cards se dividem na largura toda, alinhados com Seus veículos e Contratos e operações.',
    ],
  },
  {
    id: '2026-12-09-clientes-portal-sem-checkbox-quitacao',
    date: '2026-12-09',
    title: 'Clientes do portal sem opção de Quitação',
    tag: 'melhoria',
    items: [
      'No cadastro de Clientes do portal, a opção Quitação saiu da lista de módulos: ela aparece sozinha para quem contrata o pacote.',
      'A conta de teste da equipe continua vendo Quitação mesmo sem pacote.',
    ],
  },
  {
    id: '2026-12-09-pacotes-publico-quitacao-por-contrato',
    date: '2026-12-09',
    title: 'Pacotes e serviços para todos; Quitação só para quem contratou',
    tag: 'melhoria',
    items: [
      'Na Área do Cliente, Pacotes e serviços passa a aparecer para qualquer cliente que entrar, sem precisar liberar o módulo no cadastro.',
      'Quitação só aparece para quem tem pacote (ou o serviço de quitação) ativo. A liberação manual da equipe deixou de valer para esse módulo.',
    ],
  },
  {
    id: '2026-12-09-visao-geral-modulos-no-fim',
    date: '2026-12-09',
    title: 'Visão geral do cliente: módulos no fim e carro comprado',
    tag: 'melhoria',
    items: [
      'Na Visão geral da Área do Cliente, os cards de Seus módulos (como Investimentos) passam para baixo de Seus veículos e Contratos e operações.',
      'O card Seus veículos agora mostra também o carro comprado na Liberty, em vez de "Nenhum veículo vinculado".',
    ],
  },
  {
    id: '2026-12-09-foto-carro-comprador-preenche-card',
    date: '2026-12-09',
    title: 'Foto do carro do comprador preenche o card',
    tag: 'correcao',
    items: [
      'No card do carro do comprador, a foto agora preenche toda a área, sem faixas pretas nas laterais quando a imagem é vertical.',
    ],
  },
  {
    id: '2026-12-09-foto-do-carro-do-comprador',
    date: '2026-12-09',
    title: 'Foto do carro para o comprador',
    tag: 'correcao',
    items: [
      'Em Meus veículos e em Pacotes e serviços, o card do carro do comprador agora mostra a foto do veículo.',
    ],
  },
  {
    id: '2026-12-09-usuario-interno-senha-nao-some',
    date: '2026-12-09',
    title: 'Usuário interno novo mantém a senha ao entrar com Google',
    tag: 'correcao',
    items: [
      'Ao cadastrar um usuário em Usuários, o e-mail agora já fica confirmado. Antes, se a pessoa entrasse uma vez com o Google usando o mesmo e-mail, a senha era apagada e o login com senha dava "invalid login credentials".',
    ],
  },
  {
    id: '2026-12-09-documentos-exigem-celular-confirmado',
    date: '2026-12-09',
    title: 'Contrato e CRLV só para quem confirma o celular',
    tag: 'melhoria',
    items: [
      'Contas criadas pelo próprio cliente (Cadastro) só veem o contrato de venda e o CRLV depois de confirmar, por SMS, o celular que a Liberty tem no cadastro do veículo.',
      'O carro e o prazo para quitar continuam aparecendo normalmente. Contas criadas pela equipe ou por Primeiro acesso já liberam os documentos.',
    ],
  },
  {
    id: '2026-12-09-login-interno-avisa-cliente',
    date: '2026-12-09',
    title: 'Login interno orienta o cliente',
    tag: 'correcao',
    items: [
      'Na tela de login do sistema interno, a mensagem de erro agora vem em português ("E-mail ou senha incorretos") e indica a Área do Cliente.',
      'Foi adicionado um link "Acesse a Área do Cliente" abaixo do botão Entrar.',
    ],
  },
  {
    id: '2026-12-09-meus-veiculos-carros-comprados',
    date: '2026-12-09',
    title: 'Carro comprado aparece em Meus veículos',
    tag: 'correcao',
    items: [
      'Em Meus veículos, o cliente passa a ver o carro vinculado ao CPF dele na aba Comprador do veículo (não precisa estar marcado como vendido), com prazo para quitar, contrato de venda e CRLV, sem depender de módulo liberado no cadastro.',
    ],
  },
  {
    id: '2026-12-09-botao-salvar-fixo-carro-investimento',
    date: '2026-12-09',
    title: 'Botão de salvar fixo no cadastro de carro para investimento',
    tag: 'melhoria',
    items: [
      'Ao abrir ou editar um carro em Investimentos, os botões Cancelar e Salvar alterações ficam fixos no fundo da janela, sem precisar rolar até o fim.',
    ],
  },
  {
    id: '2026-12-09-vitrine-fotos-e-link',
    date: '2026-12-09',
    title: 'Vitrine de investimentos: todas as fotos e link limpo',
    tag: 'melhoria',
    items: [
      'Na vitrine /investimentos dá para abrir a galeria com todas as fotos do carro (clicando na foto ou em "Ver todas as fotos").',
      'Compartilhar agora envia só o link, sem título nem texto extra. Na vitrine, o link abre a própria vitrine no carro escolhido.',
    ],
  },
  {
    id: '2026-12-09-vitrine-investimentos',
    date: '2026-12-09',
    title: 'Vitrine pública de investimentos em carros',
    tag: 'novo',
    items: [
      'Nova página /investimentos, aberta a qualquer visitante, com os carros abertos para investir: foto, meta, quanto falta, rendimento e prazo estimado.',
      'O botão "Acessar investimentos" da página inicial agora abre essa vitrine. "Investir" leva ao login e, depois, direto ao aporte naquele carro.',
    ],
  },
  {
    id: '2026-12-09-login-cliente-formata-cpf',
    date: '2026-12-09',
    title: 'Login do cliente formata o CPF',
    tag: 'melhoria',
    items: [
      'No login da Área do Cliente, o campo "CPF ou e-mail" formata o CPF (000.000.000-00) enquanto o cliente digita. Com e-mail, nada muda.',
    ],
  },
  {
    id: '2026-12-09-documentos-e-prazo-do-carro-do-cliente',
    date: '2026-12-09',
    title: 'Contrato, CRLV e prazo do carro na Área do Cliente',
    tag: 'novo',
    items: [
      'Na aba Comprador do veículo, dá para enviar o contrato de venda e o CRLV (PDF ou imagem, até 4 MB).',
      'Em Pacotes e serviços, o cliente vê o carro dele (marca, modelo, ano e placa) e baixa o contrato de venda e o CRLV, ligados ao CPF do comprador.',
      'O cliente também vê quantas parcelas faltam e até quando tem para quitar, calculado pelas parcelas da venda no Financeiro.',
    ],
  },
  {
    id: '2026-12-09-busca-propostas-por-carro',
    date: '2026-12-09',
    title: 'Busca de propostas por carro',
    tag: 'melhoria',
    items: [
      'Em Propostas registradas, a busca agora encontra também pela marca, modelo ou placa do carro, além do nome do cliente.',
    ],
  },
  {
    id: '2026-12-09-avisos-em-modal',
    date: '2026-12-09',
    title: 'Confirmações em janelas do sistema',
    tag: 'melhoria',
    items: [
      'As perguntas de confirmação (cancelar contrato, excluir carro, negativar cliente, estornar lançamento e outras) agora abrem uma janela do próprio sistema, no tema claro ou escuro, em vez do aviso do navegador.',
      'Ao compartilhar um anúncio sem permissão para copiar, o link aparece numa janela para você copiar.',
      'Corrigida a linha branca que aparecia no topo dos cartões de propostas registradas no tema escuro.',
    ],
  },
  {
    id: '2026-12-08-investimento-em-carros',
    date: '2026-12-08',
    title: 'Investimento em carros',
    tag: 'novo',
    items: [
      'Em Investimentos > Investimento em carros, cadastre um carro com nome, placa, até 5 fotos, meta de captação, aporte mínimo e prazo do retorno estimado em dias.',
      'O cliente escolhe quanto quer investir e resgata em 30 dias ou no ato da venda. O pagamento do aporte é feito pelo Mercado Pago.',
      'Rendimento configurável por carro: 10% na primeira rodada do investidor e 8% nas demais, em cada tipo de resgate.',
      'Você acompanha os aportes, marca o carro como vendido e registra o resgate pago. Cada anúncio tem um botão para compartilhar o link.',
      'A aba Investimentos agora aparece para qualquer cliente logado na Área do Cliente, sem precisar liberar o módulo no cadastro.',
    ],
  },
  {
    id: '2026-12-08-pacotes-e-servicos-mercado-pago',
    date: '2026-12-08',
    title: 'Pacotes e serviços com pagamento pelo Mercado Pago',
    tag: 'novo',
    items: [
      'Na Área do Cliente, o antigo Pós-venda virou "Pacotes e serviços": Segurança (R$ 99/mês), Quitação (R$ 897 à vista ou R$ 87/mês) e Rastreamento (R$ 47,90/mês).',
      'O cliente contrata direto e paga pelo Mercado Pago. O serviço é ativado quando o pagamento é confirmado, sem proposta manual.',
      'Cada pacote tem exemplo antes de contratar e um painel de acompanhamento depois: movimentações e risco, negociações e projeção de quitação, e mapa de rastreamento.',
      'No painel interno, você atualiza o acompanhamento e informa o identificador do rastreador nos contratos de Rastreamento.',
      'Contratos antigos, com proposta e cobrança pelo Asaas, continuam como estavam.',
    ],
  },
  {
    id: '2026-12-08-login-por-cpf-e-primeiro-acesso',
    date: '2026-12-08',
    title: 'Login por CPF e primeiro acesso por SMS',
    tag: 'melhoria',
    items: [
      'Na Área do Cliente, o cliente pode entrar com CPF e senha, além de e-mail e Google.',
      'No primeiro acesso, ele informa o CPF, confirma o código enviado por SMS para o celular cadastrado e escolhe o e-mail e a senha que quiser.',
      'No cadastro do cliente do portal, passou a existir o campo de telefone, que precisa ser o mesmo celular usado no SMS.',
    ],
  },
  {
    id: '2026-11-27-indicadores-indique-e-ganhe',
    date: '2026-11-27',
    title: 'Indicadores do Indique e ganhe',
    tag: 'melhoria',
    items: [
      'Em Indicações, acompanhe o volume por mês de cadastro, o ranking de quem mais indica e as conversões no portal e em operações.',
      'Veja compras e vendas originadas por indicação, recompensas pagas e o custo em recompensas por cliente adquirido.',
      'Quem tem acesso ao Financeiro também vê a margem bruta das vendas atribuídas com preço e custo registrados.',
    ],
  },
  {
    id: '2026-11-19-recibo-de-pagamento',
    date: '2026-11-19',
    title: 'Recibo de pagamento de veículo',
    tag: 'novo',
    items: [
      'Em Contratos > Gerar, novo modelo "Recibo de pagamento": informe cliente, veículo, valor e data, e gere o PDF.',
      'Dá para escolher o veículo do estoque, informar o valor total do contrato (o recibo mostra o saldo e se o pagamento é parcial ou integral) e guardar o recibo nos documentos do veículo.',
      'O recibo busca os dados do veículo pela placa, tem a aba "Simulação" para ver como ele vai ficar antes de gerar, e todo recibo gerado entra no histórico, por mês, com o total recebido e o PDF para baixar de novo.',
      'Promessa de compra à vista: nova forma de pagamento "Combinar formas", para dividir o preço entre PIX, transferência e dinheiro (ex.: R$ 150 em PIX + R$ 200 em dinheiro). A soma precisa bater com o valor total.',
      'Gerar contrato: ao completar a placa, o sistema busca marca, modelo, ano, cor, chassi e RENAVAM; as testemunhas agora são editáveis em todos os modelos.',
    ],
  },
  {
    id: '2026-11-18-registro-de-ponto',
    date: '2026-11-18',
    title: 'Registro de ponto por QR code',
    tag: 'novo',
    items: [
      'Nova aba "Bater ponto": escaneie o QR code da empresa e registre entrada, saída para o almoço, volta e saída.',
      'O QR muda a cada 30 segundos e o horário vale o do servidor, então não dá para bater ponto de casa.',
      'Também dá para bater o ponto digital, pelo botão com localização. Tanto o QR quanto o ponto digital só liberam com o celular dentro da área da empresa; o QR é gerado só no computador.',
      'ADM supremo: nova "Folha de ponto" com horas do mês, saldo, correção de batidas, jornada por pessoa e exportação em Excel e PDF.',
    ],
  },
  {
    id: '2026-11-16-negociar-banco-inicio-atraso',
    date: '2026-11-16',
    title: 'Negociar com o banco conta do início do atraso',
    tag: 'correcao',
    items: [
      'Novo campo "Início do atraso do contrato" nos dados do cliente (aba Quitações).',
      'Os 6 meses para negociar com o banco agora contam dessa data, e não mais da data da compra.',
      'O item só aparece em Demandas depois que a data do início do atraso for preenchida.',
    ],
  },
  {
    id: '2026-11-16-metricas-diarias-vendas',
    date: '2026-11-16',
    title: 'Métricas diárias no setor Vendas',
    tag: 'melhoria',
    items: ['A aba Métricas diárias saiu do setor Geral e agora fica em Vendas, no menu lateral.'],
  },
  {
    id: '2026-11-16-locacao-opcao-aquisicao',
    date: '2026-11-16',
    title: 'Novo modelo: locação de veículo com opção de aquisição',
    tag: 'novo',
    items: [
      'Novo modelo em Contratos > Gerar contrato: aluguel mensal com entrada e parcelas, e opção de aquisição ao fim.',
      'Você preenche locatário, veículo, aluguel, dia do vencimento, entrada, parcelas, franquia do seguro e testemunhas; o valor total é calculado.',
    ],
  },
  {
    id: '2026-11-16-recuperacao-valores',
    date: '2026-11-16',
    title: 'Novo modelo: análise, cancelamento e recuperação de valores',
    tag: 'novo',
    items: [
      'Novo modelo em Contratos > Gerar contrato, com honorários de 50% só sobre os valores efetivamente recuperados.',
      'Você preenche o contratante, o veículo, a alienação fiduciária e a conta para recebimento; a prévia em A4 mostra o contrato na hora.',
    ],
  },
  {
    id: '2026-11-16-prestacao-servico-intermediacao',
    date: '2026-11-16',
    title: 'Novos modelos: prestação de serviços de intermediação',
    tag: 'novo',
    items: [
      'Dois modelos em Contratos > Gerar contrato: prestação de serviços de intermediação com um vendedor e com dois vendedores (casal).',
      'Você preenche vendedor(es), veículo, financiamento, valor e data do pagamento; a prévia em folhas A4 mostra o contrato na hora.',
      'As cláusulas do “Limpa Nome” (1.6) e do seguro prestamista (5.3) podem ser incluídas ou retiradas.',
      'Todos os contratos gerados ganharam o logo da Liberty Car como marca d’água no fundo de cada página.',
    ],
  },
  {
    id: '2026-11-16-remove-modelos-prestacao-locacao',
    date: '2026-11-16',
    title: 'Gerar contrato: modelos de prestação de serviço e locação removidos',
    tag: 'melhoria',
    items: [
      'A página de modelos agora mostra só as promessas de compra de veículo financiado (à vista e parcelada).',
      'Os contratos de prestação de serviço e de locação já anexados aos veículos continuam disponíveis em Contratos.',
    ],
  },
  {
    id: '2026-11-16-promessa-compra-parcelada',
    date: '2026-11-16',
    title: 'Novo modelo: promessa de compra parcelada',
    tag: 'novo',
    items: [
      'Em Contratos > Gerar contrato, novo modelo "Promessa de compra de veículo financiado (parcelada)", com o preço pago em parcelas mensais.',
      'Você informa a quantidade de parcelas, o valor de cada uma e os vencimentos; o texto da cláusula 6 se ajusta sozinho.',
      'Intermediador, testemunhas, cidade e data da assinatura são campos do formulário (já vêm preenchidos com os dados usuais e podem ser editados).',
      'A prévia em folhas A4 e o PDF seguem o mesmo layout do modelo enviado.',
    ],
  },
  {
    id: '2026-11-16-contrato-promessa-compra-financiado',
    date: '2026-11-16',
    title: 'Novo contrato: promessa de compra de veículo financiado',
    tag: 'novo',
    items: [
      'Em Contratos, o botão "Gerar contrato" agora abre uma página para escolher o modelo (prestação de serviço, locação ou promessa de compra).',
      'A seção "Modelos de contrato" (arquivos em branco para baixar) saiu da aba Contratos.',
      'A promessa de compra tem uma página com duas abas: "Preencher dados" e "Contrato", que mostra a prévia em folhas A4 com os campos vazios destacados.',
      'Os campos ainda vazios aparecem destacados na prévia, e o botão "Gerar PDF" libera quando tudo estiver preenchido.',
      'As parcelas vincendas são calculadas e o valor total sai também por extenso.',
      'Se escolher um veículo do estoque, o contrato é guardado nele, na categoria "Venda de veículo financiado".',
    ],
  },
  {
    id: '2026-11-16-importar-varias-abas',
    date: '2026-11-16',
    title: 'Importar planilha com várias abas',
    tag: 'melhoria',
    items: [
      'Ao importar um arquivo do Excel com mais de uma aba, todas as abas vêm marcadas e entram de uma vez.',
      'Dá para desmarcar as abas que não devem ser importadas; abas vazias ou sem coluna de nome vêm desmarcadas.',
      'As colunas são conferidas aba por aba, e a prévia mostra de qual aba e linha vem cada lead.',
      'Leads repetidos entre abas aparecem como duplicados ou divergentes.',
      'A janela de importação ficou mais compacta e ganhou uma área para arrastar e soltar o arquivo.',
    ],
  },
  {
    id: '2026-11-13-checklist-feedback-cliente',
    date: '2026-11-13',
    title: 'Checklist pós-compra: feedback do cliente',
    tag: 'melhoria',
    items: [
      'Novo item "Feedback do cliente" nas próximas etapas, antes de "Anunciar no grupo e no site".',
      'O item "Quitação" saiu do checklist, pois a quitação já tem a aba e o marcador próprios em Quitações.',
    ],
  },
  {
    id: '2026-11-13-metricas-diarias-geral',
    date: '2026-11-13',
    title: 'Métricas diárias no setor Geral',
    tag: 'melhoria',
    items: ['A aba Métricas diárias saiu do setor Financeiro e agora fica em Geral, no menu lateral.'],
  },
  {
    id: '2026-11-13-menu-por-setores',
    date: '2026-11-13',
    title: 'Menu lateral dividido por setores',
    tag: 'melhoria',
    items: [
      'O menu agora tem títulos fixos separando os setores: Geral, Veículos, Vendas, Financeiro e Gestão. Em Veículos ficam Estoque de veículos, Quitações, Checklist pós-compra, Seguro, Contratos, Manutenção e Rastreamento.',
      'Clique no título de um setor para recolher ou abrir as abas dele. O menu lembra o que você deixou fechado, e a página em que você está continua visível.',
      'Em "Organizar menu" cada um continua escolhendo a ordem das abas, mas só dentro do próprio setor. A aba "Veículos" agora se chama "Estoque de veículos".',
    ],
  },
  {
    id: '2026-11-13-aba-checklist-pos-compra',
    date: '2026-11-13',
    title: 'Aba própria para o checklist pós-compra',
    tag: 'novo',
    items: [
      'Nova aba "Checklist pós-compra" no menu, logo abaixo de Quitações. Mostra todos os veículos com quantos itens já foram feitos, e dá para marcar ou reabrir cada item ali mesmo.',
      'Filtros Pendentes, Concluídos e Todos, e busca por modelo, placa ou cliente. Veículos já quitados com o banco não aparecem.',
    ],
  },
  {
    id: '2026-11-12-excluir-tudo-leads',
    date: '2026-11-12',
    title: 'Botões de excluir mais claros',
    tag: 'melhoria',
    items: [
      'Os botões de excluir/remover (inclusive "Excluir tudo" em Leads e as lixeiras das tabelas) ganharam fundo suave e borda discreta, e se preenchem de vermelho ao passar o mouse.',
    ],
  },
  {
    id: '2026-11-12-login-legivel',
    date: '2026-11-12',
    title: 'Tela de login mais legível',
    tag: 'correcao',
    items: [
      'O título "Acessar Painel" e o rótulo "Senha" estavam em branco sobre o cartão branco e não apareciam; agora têm a cor correta.',
      'A linha do "ou" abaixo do botão Entrar ficou fina e clara, em vez de preta, e o rótulo de senha segue o padrão do campo de e-mail.',
    ],
  },
  {
    id: '2026-11-12-analytics-celulas',
    date: '2026-11-12',
    title: 'Números do Analytics em um painel só',
    tag: 'melhoria',
    items: [
      'Visitantes e pageviews (hoje e no mês) agora ficam em um único painel, divididos em células, sem os ícones.',
      'Nas células de visitantes, uma barra mostra a proporção de logados (verde) e anônimos (azul). Nas de pageviews, aparece a média de páginas por visitante.',
    ],
  },
  {
    id: '2026-11-12-pesquisa-demandas-bugs',
    date: '2026-11-12',
    title: 'Pesquisa em Demandas e em Bugs & Melhorias',
    tag: 'novo',
    items: [
      'Demandas ganhou um campo de pesquisa (título, descrição, responsável, comentário e prazo). Com texto digitado, a busca inclui as tarefas fechadas.',
      'Bugs & Melhorias ganhou um campo de pesquisa (título, descrição, onde, autor e atualizações). Com texto digitado, a busca vale para todos os meses.',
    ],
  },
  {
    id: '2026-11-12-excluir-atualizacao-feedback',
    date: '2026-11-12',
    title: 'Excluir atualização em Bugs & Melhorias',
    tag: 'novo',
    items: [
      'Cada atualização (comentário) de um report agora tem o botão "Excluir", com confirmação. As fotos anexadas a ela também são apagadas.',
    ],
  },
  {
    id: '2026-11-12-checklist-pos-compra',
    date: '2026-11-12',
    title: 'Checklist pós-compra do veículo',
    tag: 'novo',
    items: [
      'Ao abrir um veículo em Quitações, há um checklist: retirar rastreador, transferir principal condutor, remover seguro prestamista/mista, anunciar no grupo e no site, negociar com o banco e quitação. Cada item mostra quem concluiu e quando.',
      'Ao desmarcar um item já concluído, abre uma janela pedindo o motivo de ter voltado. O motivo fica registrado e aparece embaixo do item.',
      'Veículos com data da compra e itens pendentes aparecem em Demandas > Pendências e no sininho. A negociação com o banco entra 6 meses após a compra.',
    ],
  },
  {
    id: '2026-11-12-seletores-padronizados',
    date: '2026-11-12',
    title: 'Abas e filtros com o mesmo visual',
    tag: 'melhoria',
    items: [
      'Os filtros de situação em Quitações, status em Interesses e Propostas, período em Métricas, "Blocos/Lista" e as abas de Cobranças, Jurídico e Financeiro agora usam o mesmo seletor em pílulas, sem quebrar de linha.',
    ],
  },
  {
    id: '2026-11-12-placeholders-formularios',
    date: '2026-11-12',
    title: 'Exemplos de preenchimento nos formulários',
    tag: 'melhoria',
    items: [
      'Os campos em branco de contratos, propostas, anúncios, cobranças, negativação, rede de apoio, jurídico e outras telas agora mostram um exemplo do que preencher (nome, CPF, placa, valores, datas e observações).',
    ],
  },
  {
    id: '2026-11-12-quitacoes-data-compra',
    date: '2026-11-12',
    title: 'Data da compra do veículo nas Quitações',
    tag: 'melhoria',
    items: [
      'Os dados do cliente na aba Quitações ganharam o campo "Data da compra do veículo", que também aparece na ficha.',
      'Os campos em branco agora mostram um exemplo de preenchimento (placeholder).',
    ],
  },
  {
    id: '2026-11-09-skeleton-fiel',
    date: '2026-11-09',
    title: 'Telas de carregamento com o formato real',
    tag: 'melhoria',
    items: [
      'Cada tela do painel e do site agora mostra, enquanto carrega, um esqueleto com a mesma estrutura da página final (cabeçalho, abas, cartões de resumo, filtros, tabelas e listas), em vez de blocos genéricos.',
      'Telas que não tinham esqueleto ganharam o seu: Cobranças, Financeiro, Seguro, Rastreamento, Consulta FIPE, Negativações, Propostas registradas, Nova proposta, Editar proposta, login e outras.',
    ],
  },
  {
    id: '2026-11-09-site-publico-escuro',
    date: '2026-11-09',
    title: 'Site público com tema escuro e logo',
    tag: 'melhoria',
    items: [
      'O site público (home, veículos, anuncie seu veículo) ganhou o botão de tema claro/escuro no cabeçalho. A escolha vale também para o painel.',
      'O cabeçalho e o rodapé agora usam a logo da Liberty Car (azul no tema claro, branca no escuro).',
      'A capa da home ganhou manchas azuis em movimento ao fundo.',
      'Uma grade de bolinhas sutil, também em movimento, completa o fundo da capa.',
    ],
  },
  {
    id: '2026-11-09-foto-google',
    date: '2026-11-09',
    title: 'Foto do Google no menu',
    tag: 'melhoria',
    items: [
      'Quem entra com a conta Google agora vê a própria foto no menu lateral, no lugar das iniciais. Quem entra com e-mail e senha continua com as iniciais.',
    ],
  },
  {
    id: '2026-11-09-busca-ctrl-k',
    date: '2026-11-09',
    title: 'Busca rápida (Ctrl+K)',
    tag: 'novo',
    items: [
      'Aperte Ctrl+K (ou ⌘K no Mac) em qualquer tela do painel para abrir a busca e ir direto a uma aba. Use as setas e Enter; Esc fecha.',
      'A busca só mostra as telas a que você tem acesso e lembra das últimas escolhidas.',
    ],
  },
  {
    id: '2026-11-09-semanais-ajuste-form',
    date: '2026-11-09',
    title: 'Tarefas semanais: formulário mais claro',
    tag: 'correcao',
    items: [
      'No cadastro de tarefa semanal, o campo Funcionário agora começa em "Escolha o funcionário..." — antes mostrava o primeiro nome da lista sem estar selecionado, e era preciso abrir e escolher de novo.',
      'O campo Detalhes ganhou um exemplo de preenchimento.',
    ],
  },
  {
    id: '2026-11-09-tarefas-semanais',
    date: '2026-11-09',
    title: 'Tarefas semanais',
    tag: 'novo',
    items: [
      'Nova aba "Semanais" em Demandas: o ADM supremo cadastra tarefas que se repetem toda semana para cada funcionário (ex.: toda terça, verificar quitações).',
      'A tarefa do dia aparece no sininho do funcionário e continua lá, como atrasada, até ele marcar como feita.',
    ],
  },
  {
    id: '2026-11-09-quitacoes-documentos',
    date: '2026-11-09',
    title: 'Quitações: "Documentos"',
    tag: 'melhoria',
    items: [
      'Na aba Quitações, o anexo "Contrato de prestação de serviços" agora se chama "Documentos".',
    ],
  },
  {
    id: '2026-11-09-negativacao-asaas',
    date: '2026-11-09',
    title: 'Negativação (Serasa) pelo sistema',
    tag: 'novo',
    items: [
      'Nova aba "Negativações" no menu: lista as negativações em andamento, as cobranças vencidas ainda sem negativação e as encerradas.',
      'Em cobranças do Asaas vencidas, administradores podem negativar o cliente direto na parcela: o sistema consulta o Asaas, mostra o custo e envia o pedido com o contrato anexado.',
      'Dá para acompanhar o status, atualizar, reenviar documento e cancelar a negativação.',
    ],
  },
  {
    id: '2026-11-09-reserva-sobre-bruto',
    date: '2026-11-09',
    title: 'Reserva de quitação sobre o valor bruto',
    tag: 'melhoria',
    items: [
      'O % da reserva agora incide sobre o valor bruto da parcela (antes era sobre o líquido, depois da taxa do Asaas). A taxa fica por conta do caixa.',
      'A sugestão de % não pede mais a taxa estimada por parcela.',
    ],
  },
  {
    id: '2026-11-09-numero-contrato-sequencial',
    date: '2026-11-09',
    title: 'Número do contrato sequencial',
    tag: 'melhoria',
    items: [
      'O número do contrato agora é automático e fixo (não é mais digitado): sequência a partir do 818, +1 a cada proposta gerada.',
      'O mesmo número aparece no PDF e na proposta salva.',
    ],
  },
  {
    id: '2026-11-09-previa-zero',
    date: '2026-11-09',
    title: 'Salvar proposta com prévia zerada',
    tag: 'correcao',
    items: [
      'Quando a proposta prévia dá R$ 0,00 (dívida e débitos maiores que metade da FIPE), agora é possível salvar a proposta normalmente.',
    ],
  },
  {
    id: '2026-11-06-recusa-detalhes',
    date: '2026-11-06',
    title: 'Detalhes ao recusar uma proposta',
    tag: 'melhoria',
    items: [
      'Ao marcar uma proposta como recusada, agora dá para escrever o que levou à recusa em qualquer motivo (ex.: "oferecemos R$ 10 mil, o cliente queria R$ 20 mil").',
      'O texto aparece junto do motivo na lista de propostas.',
    ],
  },
  {
    id: '2026-11-06-proposta-logo-branco',
    date: '2026-11-06',
    title: 'PDF da proposta com logo branco',
    tag: 'melhoria',
    items: ['A capa do PDF da proposta agora usa o logo da Liberty Car na versão branca.'],
  },
  {
    id: '2026-11-06-sino-leva-ao-item',
    date: '2026-11-06',
    title: 'Notificações levam direto ao item',
    tag: 'melhoria',
    items: [
      'Ao clicar numa notificação do sino, você é levado ao item exato (tarefa ou manutenção), na página certa da lista.',
      'O item fica destacado com um anel que pulsa rapidamente e some suave e um aviso na tela mostra onde olhar.',
    ],
  },
  {
    id: '2026-11-06-manutencao-card-custo',
    date: '2026-11-06',
    title: 'Manutenção: card de custo completo e lista sem corte',
    tag: 'melhoria',
    items: [
      'O card "Custo baixado" agora mostra também quantas manutenções foram baixadas, o custo médio e a maior baixa.',
      'A lista de manutenções não rola mais dentro de uma área própria, então nenhuma linha fica cortada.',
    ],
  },
  {
    id: '2026-11-06-sino-por-usuario',
    date: '2026-11-06',
    title: 'Sino de notificações renovado e por usuário',
    tag: 'melhoria',
    items: [
      'Cada pessoa vê no sino só as próprias pendências (tarefas de Demandas e manutenções em que é responsável). O ADM supremo continua vendo as de todos.',
      'Novo visual: botão redondo, contador mais legível, lista separada em atrasadas, para hoje e próximas, e sino que balança ao avisar.',
      'O sino agora fica na linha do topo do conteúdo e acompanha a rolagem, sem cobrir botões ou a barra de rolagem.',
    ],
  },
  {
    id: '2026-11-06-metricas-grafico-largo',
    date: '2026-11-06',
    title: 'Métricas: gráfico de manutenções em largura total',
    tag: 'melhoria',
    items: [
      'O gráfico "Manutenções pagas" agora ocupa a largura toda, sem deixar um espaço vazio ao lado.',
    ],
  },
  {
    id: '2026-11-06-novo-logo',
    date: '2026-11-06',
    title: 'Novo logo da Liberty Car',
    tag: 'melhoria',
    items: [
      'O menu lateral e os PDFs (proposta e recibo) agora usam o novo logo da Liberty Car, com fundo transparente (e versão clara no tema escuro do menu).',
    ],
  },
  {
    id: '2026-11-05-comissao-minima',
    date: '2026-11-05',
    title: 'Comissão do vendedor: mínimo de R$ 300',
    tag: 'correcao',
    items: [
      'A comissão nunca fica abaixo de R$ 300. Os 6% só são somados quando o valor da proposta é menor que a proposta prévia (máximo R$ 1.200).',
    ],
  },
  {
    id: '2026-11-05-menu-logo',
    date: '2026-11-05',
    title: 'Logo da Liberty Car no menu lateral',
    tag: 'melhoria',
    items: [
      'O topo do menu lateral agora mostra o logo oficial da Liberty Car no lugar do ícone de carro.',
    ],
  },
  {
    id: '2026-11-05-usuarios-cadastro-tela-propria',
    date: '2026-11-05',
    title: 'Controle de Acessos: cadastro em tela própria',
    tag: 'melhoria',
    items: [
      'O formulário de cadastro de colaborador saiu do lado da lista: agora abre pelo botão "Cadastrar colaborador", numa tela só dele.',
      'A lista de colaboradores ocupa a largura toda da página.',
    ],
  },
  {
    id: '2026-11-05-proposta-pdf-valores',
    date: '2026-11-05',
    title: 'PDF da proposta: visual renovado',
    tag: 'melhoria',
    items: [
      'Os valores em reais não têm mais dois-pontos depois do "R$", e o "R$" tem o mesmo tamanho do número.',
      'O prejuízo acumulado na Proposta Comercial aparece em vermelho e negrito, e o valor de mercado/FIPE em amarelo.',
      'O título da capa ficou maior, e a última página (Proposta Comercial e Condições e Garantias) foi ampliada para ocupar a página inteira.',
    ],
  },
  {
    id: '2026-11-05-feedback-meses-progresso-fotos',
    date: '2026-11-05',
    title: 'Bugs & Melhorias: meses, andamento e fotos nas respostas',
    tag: 'melhoria',
    items: [
      'Os reports agora são vistos mês a mês, como num calendário (setas para navegar), cada mês com uma barra de andamento (% feito, em análise e não feito).',
      'O que ainda não foi feito (aberto ou em análise) continua aparecendo nos meses seguintes, marcado como "Pendente desde" o mês de origem.',
      'Há também uma barra de andamento geral no topo da página.',
      'Ao responder um report, é possível anexar fotos à atualização.',
    ],
  },
  {
    id: '2026-11-05-cobrancas-minimizar',
    date: '2026-11-05',
    title: 'Cobranças: minimizar "A receber em breve" e a Semana',
    tag: 'melhoria',
    items: [
      'O quadro "A receber em breve" e a grade da aba Semana agora têm uma seta para minimizar.',
      'A escolha fica salva neste navegador.',
      'Resumo de Cobranças redesenhado: Total contratado em destaque, com gráfico da situação da carteira (recebido, a vencer e em atraso).',
    ],
  },
  {
    id: '2026-11-05-cobrancas-semana',
    date: '2026-11-05',
    title: 'Aba Semana em Cobranças e Financeiro',
    tag: 'novo',
    items: [
      'Nova aba "Semana" em Cobranças e no Financeiro: grade de segunda a domingo com o cliente e a parcela que vence em cada dia.',
      'Mostra valor e status de cada parcela e o total a receber da semana; navegue entre semanas pelas setas.',
    ],
  },
  {
    id: '2026-11-03-asaas-reserva-quitacao',
    date: '2026-11-03',
    title: 'Cobrança pelo Asaas com reserva de quitação',
    tag: 'novo',
    items: [
      'No pagamento de uma parcela, é possível gerar Pix ou boleto pelo Asaas; o pagamento dá baixa na parcela sozinho.',
      'Cada veículo tem um percentual de reserva (sugerido pelo saldo devedor): ele é separado automaticamente do valor recebido.',
      'Estornos desfazem a baixa e a reserva; cobranças vencidas e divergências aparecem na parcela. Cartão ainda não está disponível.',
    ],
  },
  {
    id: '2026-11-03-agenda-eventos-google',
    date: '2026-11-03',
    title: 'Agenda: veja os eventos do seu Google Agenda',
    tag: 'novo',
    items: [
      'Quem conectou o Google Agenda agora vê, na aba Agenda, os eventos que adicionou direto no celular ou no Google, junto com os compromissos do painel.',
      'Esses eventos são só seus: ninguém mais vê. Para a administração ver um evento, marque "Compartilhar com a administração" nele.',
      'Eventos do Google são somente leitura no painel; para alterar, edite no Google Agenda.',
    ],
  },
  {
    id: '2026-11-03-agenda-privacidade',
    date: '2026-11-03',
    title: 'Agenda: o que você cria é só seu (a menos que compartilhe)',
    tag: 'melhoria',
    items: [
      'Cada pessoa vê os compromissos em que participa e os que ela mesma criou, inclusive os que marcou para outras pessoas.',
      'O que alguém cria na própria agenda só ele vê. Para a administração ver, é só marcar "Compartilhar com a administração" no compromisso.',
      'A administração deixa de ver automaticamente tudo o que a equipe cria; vê o que criou, o que participa e o que for compartilhado com ela.',
    ],
  },
  {
    id: '2026-11-03-agenda-todos-marcam',
    date: '2026-11-03',
    title: 'Agenda: cada um marca na própria agenda',
    tag: 'novo',
    items: [
      'Todos os usuários agora podem criar compromissos na própria agenda, com data, horário, local e descrição.',
      'Quem criou pode editar e excluir o que criou. Compromissos marcados pela administração continuam só para leitura.',
      'Com o Google Agenda conectado, o compromisso vai automaticamente para o seu Google.',
      'A administração continua podendo marcar compromissos para outras pessoas.',
    ],
  },
  {
    id: '2026-11-03-feedback-fotos',
    date: '2026-11-03',
    title: 'Bugs e melhorias: anexe fotos ao reportar',
    tag: 'novo',
    items: [
      'No "Novo report" agora dá para anexar até 5 fotos (prints do erro ou da ideia).',
      'As fotos aparecem no report e abrem em tamanho real ao clicar.',
    ],
  },
  {
    id: '2026-11-03-propostas-fechado-data-venda',
    date: '2026-11-03',
    title: 'Propostas: aba Fechado · Veículos: data da venda',
    tag: 'novo',
    items: [
      'Propostas: nova aba "Fechado". Só as propostas fechadas somam comissão e contam nas metas; "Aceita" virou uma etapa intermediária, sem comissão.',
      'Aba Fechado tem um painel de Clientes, com contatos e veículos de cada um.',
      'Ao fechar, só os ADM supremos escolhem quem fechou; para os demais a proposta fica no nome de quem fechou.',
      'Veículos: a data da venda agora é informada à mão (modal de venda, cadastro e edição) e pode ser retroativa.',
      'Veículos vendidos mostram "Vendido há X dias". Os 30 dias na vitrine contam do registro da venda.',
      'Cards de veículos alinhados na mesma altura, com os botões sem cortar; menus de seleção não ficam mais cortados dentro de janelas.',
    ],
  },
  {
    id: '2026-10-23-cobrancas-vencimento-primeira-parcela',
    date: '2026-10-23',
    title: 'Cobranças: 1ª parcela vence na data escolhida',
    tag: 'correcao',
    items: [
      'Ao criar uma cobrança mensal, a 1ª parcela às vezes vencia no dia 1º em vez da data escolhida (ex.: escolhia dia 25 e o vencimento saía 01). O sistema usava o campo "Dia do Vencimento", que vinha preenchido com 1, e ignorava a data da 1ª parcela.',
      'Agora o campo "Dia do Vencimento" foi removido: a 1ª parcela vence na data informada e as demais no mesmo dia dos meses seguintes.',
      'Cobranças já criadas não mudam — se alguma ficou com a data errada, edite o vencimento da parcela.',
    ],
  },
  {
    id: '2026-10-21-quitacoes-contratos-ordem',
    date: '2026-10-21',
    title: 'Quitações: contratos anexados e ordem por cadastro',
    tag: 'melhoria',
    items: [
      'Cada veículo da aba Quitações agora guarda o contrato do cliente e o contrato de prestação de serviços (PDF ou imagem).',
      'Os veículos mais recentes aparecem em cima, em vez da ordem alfabética.',
    ],
  },
  {
    id: '2026-10-16-quitacoes-por-veiculo',
    date: '2026-10-16',
    title: 'Quitações reorganizada por veículo',
    tag: 'melhoria',
    items: [
      'A aba Quitações agora tem uma linha por veículo, com situação (Não quitado ou Quitado), último valor negociado e data. Os não quitados aparecem primeiro, e há filtro para separar quitados de não quitados.',
      'Atualizar o valor da quitação agora é feito dentro de cada veículo ("Atualizar valor"). O histórico fica na linha expandida. O ícone de visto marca o veículo como quitado.',
      'Cada veículo tem uma ficha com os dados para ligar ao banco: nome do cliente, CPF, idade (calculada da data de nascimento), nome do pai e da mãe, endereço, banco, número do contrato, vencimento e valor da parcela.',
      'Novo botão "Veículo de terceiro", para cadastrar carros de clientes que contrataram o serviço e negociar a quitação deles aqui.',
    ],
  },
  {
    id: '2026-10-16-afazeres-novo-no-topo',
    date: '2026-10-16',
    title: 'Afazer novo fica no topo',
    tag: 'melhoria',
    items: ['Em Demandas, ao adicionar um afazer em "Meus afazeres", ele entra no topo da lista em vez de ir para o fim.'],
  },
  {
    id: '2026-10-16-padrao-edicao',
    date: '2026-10-16',
    title: 'Novo padrão de edição em Veículos',
    tag: 'melhoria',
    items: [
      'Clicar no nome ou na miniatura do veículo abre os detalhes, com o mais importante no topo (foto, preço) e as outras abas abaixo. O botão Editar abre o formulário.',
      'Ao salvar ou cancelar a edição, a tela volta ao ponto da lista onde você estava e destaca o veículo; a confirmação aparece como aviso.',
      'Os filtros da lista de veículos são lembrados ao sair e voltar.',
      'Remover um veículo agora explica o que será apagado (fotos e contratos) e o que continua (histórico das outras abas).',
    ],
  },
  {
    id: '2026-10-16-busca-filtros',
    date: '2026-10-16',
    title: 'Busca e filtros padronizados',
    tag: 'melhoria',
    items: [
      'Veículos, Propostas, Cobranças, Manutenção e Quitações buscam por nome, modelo, placa e CPF (sem diferenciar acentos, e o CPF vale com ou sem pontos).',
      'Os filtros em uso aparecem como etiquetas: clique em uma para removê-la, ou em "Limpar tudo".',
      'Manutenção e Quitações ganharam filtro por data. O cabeçalho da tabela de Manutenção fica fixo ao rolar.',
    ],
  },
  {
    id: '2026-10-16-seguro',
    date: '2026-10-16',
    title: 'Nova aba Seguro',
    tag: 'novo',
    items: [
      'Aba Seguro: acompanhe o cancelamento do seguro de cada veículo com situação (Pendente, Cancelado ou Não existe), valor previsto de reembolso e valor realmente cancelado.',
      'Na aba Veículos, cada card mostra a situação do seguro, a última negociação e o total de manutenção.',
      'Na aba Quitações, cada registro mostra a foto de capa do veículo.',
    ],
  },
  {
    id: '2026-10-14-cobrancas-avalista',
    date: '2026-10-14',
    title: 'Avalista nas cobranças parceladas',
    tag: 'novo',
    items: [
      'Cobranças parceladas podem ter um avalista (nome, CPF, telefone, endereço, estado civil e cônjuge se casado).',
      'Dá para adicionar, alterar ou remover o avalista depois, em "Editar". Ele aparece na aba Clientes.',
    ],
  },
  {
    id: '2026-10-14-cobrancas-clientes',
    date: '2026-10-14',
    title: 'Cadastro de clientes nas cobranças',
    tag: 'novo',
    items: [
      'Toda nova cobrança exige CPF, telefone, endereço e estado civil do cliente (local de trabalho é opcional).',
      'Se o cliente for casado, os dados do cônjuge também são obrigatórios.',
      'Nova aba "Clientes" em Cobranças, com os dados de cada cliente e as cobranças dele.',
      'Cobranças antigas podem ser completadas em "Editar".',
    ],
  },
  {
    id: '2026-10-14-afazeres-urgencia-ordem',
    date: '2026-10-14',
    title: 'Urgência e ordem nos meus afazeres',
    tag: 'melhoria',
    items: [
      'Cada afazer pessoal agora tem nível de urgência (urgente, importante ou normal); clique na etiqueta para mudar.',
      'Use as setas para subir ou descer um item na lista, ou "Ordenar por urgência" para trazer os urgentes para cima.',
    ],
  },
  {
    id: '2026-10-14-cobrancas-lixeira',
    date: '2026-10-14',
    title: 'Lixeira nas cobranças',
    tag: 'novo',
    items: [
      'Excluir uma cobrança agora a move para a lixeira (botão "Lixeira" no topo da página).',
      'Dá para restaurar em até 60 dias, com as receitas do financeiro de volta; depois disso ela é apagada de vez.',
    ],
  },
  {
    id: '2026-10-07-custo-efetivo-completo',
    date: '2026-10-07',
    title: 'Custo efetivo total completo e banco nos cards',
    tag: 'correcao',
    items: [
      'O custo efetivo total agora soma também cartório, documentação, seguro e outros custos, além de aquisição, débitos e manutenções. O transporte entra como "Translado" nos débitos.',
      'Os cards de veículos mostram o banco e o telefone da acessória, junto com a quitação estimada e a última quitação negociada (com a data).',
    ],
  },
  {
    id: '2026-10-07-quitacao-estimada',
    date: '2026-10-07',
    title: 'Veículos: quitação estimada em cada veículo',
    tag: 'melhoria',
    items: [
      'Cada veículo mostra a quitação estimada: parcela × parcelas restantes, menos o % de desconto do banco (mesma regra da Proposta).',
      'Saiu o campo de taxa de juros e a projeção com juros, que não entravam nessa conta.',
    ],
  },
  {
    id: '2026-10-07-veiculos-comprador-abas',
    date: '2026-10-07',
    title: 'Veículos: abas Proprietário, Comprador e Veículo',
    tag: 'melhoria',
    items: [
      'O cadastro do veículo agora tem 3 abas (no celular e no computador): Proprietário, Comprador e Veículo. Financeiro e contratos ficam dentro de Veículo.',
      'Nova aba Comprador com nome, CPF, endereço, cidade e telefone.',
      'O Proprietário agora também tem telefone.',
    ],
  },
  {
    id: '2026-10-07-interesses',
    date: '2026-10-07',
    title: 'Nova aba Interesses',
    tag: 'novo',
    items: [
      'Aba Interesses: registre o carro que o cliente quer, como uma encomenda (marca, modelo, ano, preço máximo, câmbio, combustível, cor). Cada pedido tem status Ativo, Atendido ou Cancelado.',
      'Cada interesse ativo mostra os veículos do estoque que combinam com o pedido.',
      'Ao cadastrar um veículo novo, o painel avisa quais clientes têm interesse nele, com nome e telefone.',
    ],
  },
  {
    id: '2026-10-06-quitacoes',
    date: '2026-10-06',
    title: 'Nova aba Quitações',
    tag: 'novo',
    items: [
      'Aba Quitações: registre o valor de quitação negociado com o banco e a data, por veículo. Todo o histórico fica lá e dá para editar ou excluir.',
      'Na aba Veículos, cada veículo mostra só a última quitação (valor e data), com atalho para o histórico dele.',
    ],
  },
  {
    id: '2026-10-06-veiculos-subpastas-mobile',
    date: '2026-10-06',
    title: 'Veículos: formulário em sub-pastas no celular',
    tag: 'melhoria',
    items: [
      'No celular, o formulário de veículo agora tem abas: Proprietário, Veículo, Financeiro e Venda e contratos. No computador continua tudo numa página só.',
      'Se faltar um campo obrigatório em outra aba, o sistema abre a aba certa e mostra o aviso.',
    ],
  },
  {
    id: '2026-10-06-proposta-motivo-recusa',
    date: '2026-10-06',
    title: 'Motivo da recusa nas propostas',
    tag: 'melhoria',
    items: [
      'Ao marcar uma proposta como recusada, escolha o motivo (preço, cliente desistiu, fechou com outro comprador, documentação, sem retorno ou outro).',
      'O motivo aparece na proposta e dá para filtrar as recusadas por motivo. As antigas ficam como "Não informado".',
    ],
  },
  {
    id: '2026-10-06-veiculos-telefones-canal',
    date: '2026-10-06',
    title: 'Veículos: mais telefones da assessoria e canal de aquisição',
    tag: 'melhoria',
    items: [
      'Na assessoria de cobrança do veículo dá para adicionar mais de um telefone, com o botão "Adicionar telefone". A quitação atual do veículo fica logo abaixo.',
      'Novo campo "Canal de aquisição" no veículo: Meta Ads, Google Ads, Indicação, Terceiros ou Outro.',
    ],
  },
  {
    id: '2026-10-03-metricas-cores',
    date: '2026-10-04',
    title: 'Cores dos gráficos da Visão Geral',
    tag: 'melhoria',
    items: [
      'Botão "Cores" na Visão Geral: escolha a cor do faturamento, dos custos e do lucro negativo nos gráficos. A escolha é só sua e "Restaurar padrão" volta às cores originais.',
    ],
  },
  {
    id: '2026-10-04-propostas-status-recusada',
    date: '2026-10-04',
    title: 'Propostas em aberto, recusadas e aceitas',
    tag: 'melhoria',
    items: [
      'Cada proposta registrada tem um selo que pode ser trocado entre Em aberto, Recusada e Aceita. Ao marcar como Aceita, o sistema pergunta quem fechou.',
      'Só as propostas aceitas entram na comissão e nas metas. Dá para filtrar a lista por status.',
    ],
  },
  {
    id: '2026-10-04-propostas-abre-registros',
    date: '2026-10-04',
    title: 'Propostas abre nos registros e comissões',
    tag: 'melhoria',
    items: [
      'A aba Propostas agora abre direto nos registros e comissões.',
      'As propostas enviadas pelo site para os veículos ficam no botão "Propostas de veículos", que mostra quantas estão aguardando resposta.',
    ],
  },
  {
    id: '2026-10-04-veiculos-modo-lista',
    date: '2026-10-04',
    title: 'Veículos em lista ou em blocos',
    tag: 'melhoria',
    items: [
      'Na aba Veículos, os botões "Blocos" e "Lista" ao lado dos filtros trocam o jeito de ver o estoque. A lista mostra um veículo por linha, com foto pequena, placa, situação, cidade e preço.',
      'A escolha fica guardada no seu navegador.',
    ],
  },
  {
    id: '2026-10-04-contratos-modelos',
    date: '2026-10-04',
    title: 'Modelos de contrato',
    tag: 'novo',
    items: [
      'Na aba Contratos, o novo quadro "Modelos de contrato" guarda os contratos em branco: envie o arquivo (Word, .odt ou PDF) com o nome do contrato.',
      'Qualquer pessoa com acesso a Contratos baixa o modelo para preencher. Dá para renomear e excluir.',
    ],
  },
  {
    id: '2026-10-04-manutencao-baixa-financeiro',
    date: '2026-10-04',
    title: 'Baixa de manutenção vai para o Financeiro',
    tag: 'correcao',
    items: [
      'Ao dar baixa numa manutenção, o valor pago entra automaticamente como despesa "Manutenção" no Financeiro, com a data do dia.',
      'Estornar a baixa ou excluir a manutenção também tira a despesa do Financeiro.',
    ],
  },
  {
    id: '2026-10-03-ler-placa-camera-ia',
    date: '2026-10-03',
    title: 'Leitura de placa pela câmera mais precisa',
    tag: 'melhoria',
    items: [
      'O botão "Câmera" da Consulta FIPE agora lê a placa com inteligência artificial: acerta mesmo com a foto um pouco de longe, de lado ou com pouca luz.',
    ],
  },
  {
    id: '2026-10-03-ler-placa-camera',
    date: '2026-10-03',
    title: 'Ler placa pela câmera',
    tag: 'novo',
    items: [
      'Na Consulta FIPE, o botão "Câmera" abre a câmera do celular: tire uma foto da placa e o sistema lê os caracteres e já busca a FIPE e os dados do veículo.',
      'A leitura é feita no próprio aparelho. Para acertar, fotografe de perto, com a placa reta e bem iluminada. Se não conseguir ler, é só digitar.',
    ],
  },
  {
    id: '2026-10-03-metricas-diarias',
    date: '2026-10-03',
    title: 'Nova aba "Métricas diárias"',
    tag: 'novo',
    items: [
      'Vendedores preenchem os números do dia: leads, atendidos, retornaram, propostas, concluídos e follow up. Dá para corrigir um dia anterior escolhendo a data.',
      'Cada vendedor vê o próprio histórico e a média por dia no mês; o admin vê o time inteiro, com a média de cada um e da equipe.',
    ],
  },
  {
    id: '2026-10-03-rede-de-apoio',
    date: '2026-10-03',
    title: 'Nova aba "Rede de apoio"',
    tag: 'novo',
    items: [
      'Cadastre amigos, parceiros, conhecidos e mentorados com a cidade e o estado onde moram, telefone e se podem receber ou ir ver um veículo.',
      'A lista fica agrupada por estado, com busca por nome ou cidade e botão direto para o WhatsApp. Serve para achar alguém de confiança quando fechamos negócio longe da sede.',
    ],
  },
  {
    id: '2026-10-03-cobrancas-dias-vencimento-desktop',
    date: '2026-10-03',
    title: 'Dias até o vencimento no computador',
    tag: 'melhoria',
    items: [
      'Em Cobranças, no computador, a coluna Vencimento das parcelas agora mostra quantos dias faltam ("em 4 dias") ou há quantos dias está atrasada, como já aparecia no celular.',
    ],
  },
  {
    id: '2026-10-03-propostas-card-recolhido',
    date: '2026-10-03',
    title: 'Propostas registradas mais compactas no celular',
    tag: 'melhoria',
    items: [
      'No celular, cada proposta registrada aparece resumida (cliente, veículo e comissão). Toque na setinha para ver contato, valores e os botões de fechar, baixar, editar e excluir.',
    ],
  },
  {
    id: '2026-10-03-leads-card-recolhido',
    date: '2026-10-03',
    title: 'Leads mais compactos no celular',
    tag: 'melhoria',
    items: [
      'No celular, cada lead aparece resumido (nome, CPF, cidade e veículo). Toque na setinha para ver os detalhes, registrar visita e as ações.',
    ],
  },
  {
    id: '2026-10-03-cargo-financeiro',
    date: '2026-10-03',
    title: 'Novo cargo "Financeiro"',
    tag: 'novo',
    items: [
      'Novo cargo "Financeiro" em Usuários: acessa Financeiro e Cobranças, além de Demandas, Agenda, Novidades e Bugs & Melhorias. Como nos outros cargos, dá para liberar ou bloquear abas nas permissões de cada pessoa.',
    ],
  },
  {
    id: '2026-10-03-modal-rolagem-mobile',
    date: '2026-10-03',
    title: 'Janelas longas rolam no celular',
    tag: 'correcao',
    items: [
      'No celular, janelas com muitos campos (como "Novo compromisso" na Agenda) agora rolam por dentro, e o botão de salvar sempre fica acessível.',
    ],
  },
  {
    id: '2026-10-03-juros-ate-pagamento-parcial',
    date: '2026-10-03',
    title: 'Pagamento atrasado quita primeiro a multa e os juros',
    tag: 'correcao',
    items: [
      'Quando o cliente paga uma parcela atrasada, o pagamento quita primeiro a multa e os juros acumulados até aquele dia, e o restante abate a parcela.',
      'Depois disso, os juros correm só sobre o que sobrou da parcela.',
    ],
  },
  {
    id: '2026-10-03-encargos-sobre-saldo',
    date: '2026-10-03',
    title: 'Multa e juros sobre o saldo em aberto',
    tag: 'melhoria',
    items: [
      'A multa de 5% é cobrada logo após o vencimento, sobre o que estava em aberto naquele dia: se o cliente pagou parte da parcela até o vencimento, a multa fica só sobre o restante.',
      'Pagamento parcial agora abate primeiro a parcela. Os juros (0,33% ao dia, compostos, nunca sobre a multa) passam a correr só sobre o que ficou em aberto, a partir da data do pagamento.',
      'Quem paga atrasado só o valor da parcela continua devendo a multa e os juros daquele dia.',
    ],
  },
  {
    id: '2026-10-03-encargos-cobrancas-antigas',
    date: '2026-10-03',
    title: 'Multa e juros também nas cobranças antigas',
    tag: 'melhoria',
    items: [
      'As cobranças criadas antes da regra de multa e juros passam a cobrar encargos por atraso, mas só nas parcelas que vencem a partir de 03/10/2026. Parcelas que venceram antes continuam sem multa e juros.',
    ],
  },
  {
    id: '2026-10-03-visao-geral-metricas',
    date: '2026-10-03',
    title: 'Métricas mudaram para a Visão Geral',
    tag: 'melhoria',
    items: [
      'Os gráficos de faturamento, custos, lucro, veículos e manutenções saíram do Financeiro e agora são a própria Visão Geral (só para a diretoria).',
    ],
  },
  {
    id: '2026-10-03-financeiro-metricas',
    date: '2026-10-03',
    title: 'Métricas da empresa na Visão Geral',
    tag: 'novo',
    items: [
      'A Visão Geral (só para a diretoria) agora mostra as métricas da empresa: gráficos de faturamento, custos e lucro mês a mês, para comparar com os meses anteriores.',
      'Também mostra quantos veículos foram adquiridos e quantas manutenções foram pagas em cada mês, com os valores.',
      'Escolha ver 3, 6 ou 12 meses; os cards comparam o mês atual com o anterior. Dá para ver tudo em tabela.',
      'Novo campo "Data de aquisição" no cadastro do veículo: é ela que define o mês da compra nas métricas (sem ela, vale a data de cadastro).',
    ],
  },
  {
    id: '2026-10-03-juridico-ultima-movimentacao',
    date: '2026-10-03',
    title: 'Última movimentação nos processos',
    tag: 'melhoria',
    items: [
      'A lista de processos do Jurídico agora mostra a "Última movimentação": a anotação mais recente do processo, com quem escreveu e a data.',
      'As colunas Tipo, Responsável e Prazo saíram da lista (continuam no cadastro do processo). Clique na movimentação para abrir as anotações.',
    ],
  },
  {
    id: '2026-10-03-agenda',
    date: '2026-10-03',
    title: 'Agenda de compromissos com Google Agenda',
    tag: 'novo',
    items: [
      'Nova aba "Agenda": a administração marca compromissos com data, horário, local e participantes.',
      'Clique em "Conectar Google Agenda" uma vez e os compromissos em que você participa aparecem sozinhos na sua agenda do Google, no celular e no computador. Mudou ou cancelou no painel, muda lá também.',
      'No app Liberty Car para computador, a conexão abre no navegador; depois é só voltar para o app.',
    ],
  },
  {
    id: '2026-10-02-juridico-aba-contratos',
    date: '2026-10-02',
    title: 'Aba "Contratos recebidos" no Jurídico',
    tag: 'melhoria',
    items: [
      'Os contratos enviados pelo setor de Contratos agora têm uma aba própria no Jurídico, em vez de ficarem no fim da lista de processos.',
      'Dá para buscar por documento, veículo ou quem enviou e filtrar entre pendentes e já registrados como processo.',
    ],
  },
  {
    id: '2026-10-02-acesso-adm-supremo',
    date: '2026-10-02',
    title: 'Visão Geral e Usuários só para a diretoria',
    tag: 'melhoria',
    items: [
      'A Visão Geral e a aba Usuários agora são exclusivas da diretoria. Para os demais, o painel abre direto em Demandas.',
    ],
  },
  {
    id: '2026-10-02-organizar-menu',
    date: '2026-10-02',
    title: 'Organize o seu menu',
    tag: 'novo',
    items: [
      'Novo botão "Organizar menu", no rodapé do menu lateral: use as setas para colocar os itens na ordem que preferir. A ordem é só sua e vale em qualquer aparelho.',
      '"Restaurar padrão" volta para a ordem original, que também foi reorganizada (Demandas logo abaixo da Visão Geral).',
      'O menu agora mostra quantas tarefas você tem pendentes em Demandas.',
    ],
  },
  {
    id: '2026-10-02-metas-valor-fipe',
    date: '2026-10-02',
    title: 'Meta em R$ pelo valor FIPE',
    tag: 'melhoria',
    items: [
      'Nas Metas, a meta em R$ agora soma o valor FIPE dos veículos das propostas fechadas (antes era o valor da proposta).',
      'A lista de propostas fechadas de cada meta mostra o valor FIPE de cada uma.',
    ],
  },
  {
    id: '2026-10-02-tarefas-prioridade',
    date: '2026-10-02',
    title: 'Prioridade nas tarefas',
    tag: 'melhoria',
    items: [
      'Cada tarefa agora tem prioridade: Urgente, Importante ou Normal. A administração escolhe ao criar ou editar.',
      'Tarefas urgentes e importantes ganham uma tag colorida e aparecem primeiro na lista.',
      'Dá para filtrar a lista pela prioridade.',
    ],
  },
  {
    id: '2026-10-02-metas-vendedores',
    date: '2026-10-02',
    title: 'Metas de vendas com bônus',
    tag: 'novo',
    items: [
      'Nova aba "Metas": a administração define a meta do mês de cada vendedor (em veículos fechados, em R$ pela soma do valor FIPE dos veículos, ou as duas — a administração escolhe se basta bater uma ou se precisa bater as duas) e o bônus ao bater a meta.',
      'Em Propostas registradas, use "Marcar como fechada" e escolha quem fechou; a barra da meta do vendedor vai enchendo a cada proposta fechada no mês.',
      'Ao bater a meta dentro do mês, o bônus fica liberado e aparece como pago quando a administração confirmar o pagamento.',
    ],
  },
  {
    id: '2026-10-02-leads-resultado-visita',
    date: '2026-10-02',
    title: 'Resultado da visita nos Leads',
    tag: 'novo',
    items: [
      'Botão "Visita" em cada lead: marque o resultado (positiva, negativa, endereço não encontrado, não mora mais no endereço, ninguém em casa / não atendeu ou retornar), a data e uma observação.',
      'Em "Retornar", informe a data de retorno; retornos de hoje e atrasados ficam em destaque.',
      'Cada lead guarda o histórico de visitas; a lista mostra a última, e dá para filtrar pelas colunas "Última visita" e "Retornar em".',
    ],
  },
  {
    id: '2026-10-01-leads-filtro-excel',
    date: '2026-10-01',
    title: 'Filtro estilo Excel na lista de Leads',
    tag: 'melhoria',
    items: [
      'Cada coluna da lista de Leads (e da Prospecção no Jurídico) ganhou a setinha de filtro, como no Excel: marque os valores que quer ver, pesquise dentro da coluna e classifique de A a Z ou do menor para o maior.',
      'Dá para combinar filtros em várias colunas; a coluna filtrada fica com o funil destacado e "Limpar filtros" tira tudo de uma vez.',
      'No celular, use o botão de funil ao lado da busca.',
    ],
  },
  {
    id: '2026-10-01-tarefas',
    date: '2026-10-01',
    title: 'Aba Tarefas',
    tag: 'novo',
    items: [
      'Nova aba "Tarefas" no menu: a administração atribui tarefas com prazo a cada usuário.',
      'Na tarefa, marque "Concluí" (com um comentário, se quiser) ou "Não concluí" explicando o motivo. Dá para mudar a resposta até a tarefa ser fechada.',
      'O número ao lado de "Tarefas" no menu mostra quantas tarefas pendentes você tem; as atrasadas ficam em vermelho.',
      'Tarefa concluída que não precisa mais aparecer? Use "Pedir ao ADM para excluir".',
      '"Meus afazeres" na aba Tarefas: sua lista pessoal de to-do, só você vê. Marque, edite e limpe os concluídos.',
    ],
  },
  {
    id: '2026-09-29-leads',
    date: '2026-09-29',
    title: 'Aba Leads e cargo Vendedor externo',
    tag: 'novo',
    items: [
      'Nova aba "Leads" no menu, com a mesma lista da Prospecção de clientes do Jurídico (WhatsApp, e-mail de oferta, Maps/Waze, importação da planilha).',
      'Novo cargo "Vendedor externo" em Usuários: por padrão acessa Leads, Propostas e Consulta FIPE. O admin pode liberar ou bloquear abas nas permissões.',
      'Prospecção no celular agora aparece em cartões, mostra 30 registros por página, ganhou o campo Placa e um botão de tela cheia.',
    ],
  },
  {
    id: '2026-09-28-juridico-prospeccao',
    date: '2026-09-28',
    title: 'Prospecção de clientes no Jurídico',
    tag: 'novo',
    items: [
      'Nova tabela "Prospecção de clientes" na aba Jurídico, com processo, executado, banco, veículo, dados do financiamento e contatos.',
      'Cadastre um registro de cada vez ou use "Colar da planilha" para importar várias linhas copiadas do Excel de uma vez.',
      'Botão "Proposta" em cada linha abre o cadastro de proposta já preenchido (cliente, veículo, banco e parcelas). Se faltar CPF, telefone, e-mail ou veículo, o sistema pede antes.',
      'Quem tem celular válido ganha botão de WhatsApp; quem tem e-mail ganha botão para enviar uma oferta pelo veículo, com texto pronto e editável.',
    ],
  },
  {
    id: '2026-09-27-contas-fixas-nao-pagas',
    date: '2026-09-27',
    title: 'Contas fixas não pagas em destaque',
    tag: 'melhoria',
    items: [
      'Contas fixas vencidas e não pagas aparecem em vermelho no topo do Financeiro — nas abas "Lançamentos" e "Contas fixas" —, em qualquer mês que você estiver vendo.',
      'Dá para marcar como paga direto dali — a conta some do aviso assim que é paga.',
    ],
  },
  {
    id: '2026-09-27-contas-fixas',
    date: '2026-09-27',
    title: 'Contas fixas no Financeiro',
    tag: 'novo',
    items: [
      'Nova aba "Contas fixas" dentro do Financeiro para cadastrar aluguel, luz, internet e outras contas que se repetem (mensais ou anuais).',
      'Veja no mês o que já foi pago, o que vence hoje e o que está vencido.',
      'Ao marcar uma conta como paga, a despesa entra automaticamente nos lançamentos do mês.',
    ],
  },
  {
    id: '2026-09-25-galeria-fotos-mobile',
    date: '2026-09-25',
    title: 'Galeria de fotos em tela cheia no celular',
    tag: 'melhoria',
    items: [
      'Ao ampliar as fotos de um veículo pelo celular, a foto agora ocupa a tela inteira — antes, fotos em pé ficavam pequenas no meio da tela.',
      'Deslize para o lado para trocar de foto e para baixo para fechar.',
      'Miniaturas de todas as fotos na parte de baixo: toque em uma para ir direto até ela.',
      'Com a foto ampliada (toque nela), arraste o dedo para ver os detalhes.',
      'Vale para a página do veículo no site e para as fotos do estoque e dos anúncios no painel.',
    ],
  },
  {
    id: '2026-09-25-contrato-upload-direto',
    date: '2026-09-25',
    title: 'Contratos grandes voltam a ser anexados',
    tag: 'correcao',
    items: [
      'PDFs de contrato acima de ~4,5MB falhavam ao anexar, mesmo dentro do limite de 10MB. Agora o arquivo vai direto para o armazenamento e qualquer PDF de até 10MB funciona.',
    ],
  },
  {
    id: '2026-09-24-encargos-atraso',
    date: '2026-09-24',
    title: 'Multa e juros por atraso nas cobranças',
    tag: 'novo',
    items: [
      'Cobranças novas cobram multa de 5% + juros de 10% ao mês, calculados por dia de atraso (30 dias = 10%).',
      'A parcela atrasada mostra a multa, os juros e o total atualizado do dia.',
      'Ao registrar um pagamento, o valor sugerido já inclui os encargos até a data escolhida; o pagamento quita primeiro multa/juros e depois a parcela.',
      'Botão "Isentar" retira multa e juros de uma parcela, registrando quem isentou e o motivo.',
      'E-mail de atraso e comprovante de pagamento (e-mail + PDF) mostram os encargos.',
      'Cobranças cadastradas antes desta atualização continuam sem encargos.',
    ],
  },
  {
    id: '2026-09-10-veiculos-vendidos',
    date: '2026-09-10',
    title: 'Veículos vendidos no site',
    tag: 'novo',
    items: [
      'No estoque, a visibilidade do veículo agora tem três opções: Disponível, Vendido e Privado.',
      'Ao marcar como "Vendido", o carro sai da vitrine principal e aparece numa seção "Vendidos recentemente" na home, com selo de vendido e sem exibir o valor.',
      'Veículos vendidos ficam expostos por 30 dias e depois são removidos automaticamente, junto com as fotos.',
      'Dá pra voltar atrás: mudar de "Vendido" para "Disponível" recoloca o carro no estoque e zera a contagem dos 30 dias.',
    ],
  },
  {
    id: '2026-09-10-visitantes-do-site',
    date: '2026-09-10',
    title: 'Visitantes do site',
    tag: 'novo',
    items: [
      'Nova aba "Visitantes" no menu (só admin): mostra quantas pessoas acessam o site.',
      'Visitantes de hoje e do mês, separando quem está logado de quem é anônimo, mais os pageviews.',
      'Gráfico dos últimos 30 dias e ranking dos veículos mais vistos.',
      'A conta usa um identificador anônimo por navegador (sem dados pessoais); a navegação interna do painel não é contabilizada.',
    ],
  },
  {
    id: '2026-09-10-remover-foto-veiculo-mobile',
    date: '2026-09-10',
    title: 'Remover fotos de veículo no celular',
    tag: 'melhoria',
    items: [
      'No cadastro/edição de veículo pelo celular, o "X" de cada foto agora fica sempre visível (antes só aparecia com o mouse em cima, o que não dava no toque).',
      'Ao tocar no "X" o sistema pede confirmação antes de tirar a foto da galeria, evitando remoção acidental.',
      'A foto só sai de vez quando você salva as alterações do veículo.',
    ],
  },
  {
    id: '2026-09-07-baixa-manutencao',
    date: '2026-09-07',
    title: 'Baixa de manutenção (valor + comprovante)',
    tag: 'melhoria',
    items: [
      'A manutenção agora é cadastrada sem valor — só os dados do serviço.',
      'Quando o serviço termina, use "Dar baixa": informe o valor pago e, se quiser, anexe um comprovante (PDF ou imagem). A baixa marca a manutenção como Concluída.',
      'Só manutenção com baixa entra no "Custo efetivo total" do veículo. Dá para "Estornar" uma baixa (admin).',
      'Manutenções antigas que já tinham custo continuam contando normalmente.',
    ],
  },
  {
    id: '2026-09-06-custo-efetivo-total-veiculo',
    date: '2026-09-06',
    title: 'Custo efetivo total do veículo',
    tag: 'melhoria',
    items: [
      'O formulário de veículo agora mostra o "Custo efetivo total" — soma dos débitos do veículo, do preço de aquisição e das manutenções do veículo.',
      'Cada manutenção com baixa entra como uma linha "Manutenção — <tipo>" e é somada automaticamente; ao dar baixa, estornar ou remover uma manutenção o total é atualizado.',
      'É um valor interno de controle de custo; não aparece em propostas, PDF nem no site.',
      'Novo débito "Translado": custo para transportar o veículo (ex.: gasolina para buscá-lo).',
    ],
  },
  {
    id: '2026-09-06-preco-aquisicao-veiculo',
    date: '2026-09-06',
    title: 'Preço de aquisição do veículo',
    tag: 'melhoria',
    items: [
      'No cadastro/edição de veículo agora dá para registrar o "Preço de Aquisição" — quanto foi pago para obter o veículo.',
      'É um valor interno de controle de custo: não entra no total de débitos e não aparece em propostas, PDF nem no site.',
    ],
  },
  {
    id: '2026-09-06-debitos-veiculo-ajustes',
    date: '2026-09-06',
    title: 'Débitos do veículo revisados',
    tag: 'melhoria',
    items: [
      '"Arrastamento / Guincho" agora se chama "Cegonha / Guincho".',
      'Removidos os itens "DPVAT" e "IPVA parcelado".',
      '"Débitos no RENAVAM" foi substituído por "Procurações".',
    ],
  },
  {
    id: '2026-09-02-categorias-de-contrato',
    date: '2026-09-02',
    title: 'Tipo de contrato',
    tag: 'novo',
    items: [
      'Ao anexar um contrato a um veículo agora é obrigatório escolher o tipo: Prestação de Serviço, Venda de veículo financiado, Locação de veículo, Locação com venda de veículo, Financiamento do cliente ou CRLV.',
      'O administrador pode criar outros tipos em "Outros" e gerenciá-los pelo botão "Categorias" na tela de Contratos.',
      'A tela de Contratos ganhou filtro por tipo, e dá para classificar contratos que já estavam anexados sem categoria.',
    ],
  },
  {
    id: '2026-08-31-feedback-bugs-melhorias',
    date: '2026-08-31',
    title: 'Bugs & Melhorias',
    tag: 'novo',
    items: [
      'Nova página no menu para reportar bugs do sistema e sugerir melhorias.',
      'Todo mundo vê a lista de reports e o status de cada um.',
      'Cada report pode ser bug ou melhoria, com título, descrição e a tela onde aconteceu.',
    ],
  },
  {
    id: '2026-08-31-comprovante-email',
    date: '2026-08-31',
    title: 'Comprovante de pagamento por e-mail',
    tag: 'novo',
    items: [
      'Ao registrar um pagamento de parcela, o cliente recebe automaticamente um e-mail com o comprovante e um recibo em PDF anexo.',
      'Pagamento parcial e quitação têm comprovantes diferentes (o parcial mostra o saldo restante).',
      'Se o cliente não tiver e-mail cadastrado, o sistema pede um na hora e salva no cadastro.',
    ],
  },
  {
    id: '2026-08-31-central-novidades',
    date: '2026-08-31',
    title: 'Central de novidades',
    tag: 'novo',
    items: [
      'Esta janela mostra o que mudou no sistema a cada atualização.',
      'O histórico completo fica em "Novidades", no menu lateral.',
    ],
  },
]

/**
 * Entradas mais novas que `lastSeenId` (todas, se `lastSeenId` for null ou não
 * existir mais no array). Como `CHANGELOG` está em ordem decrescente, retorna o
 * prefixo do array até encontrar `lastSeenId`.
 */
export function entriesSince(lastSeenId: string | null): ChangelogEntry[] {
  if (!lastSeenId) return CHANGELOG
  const idx = CHANGELOG.findIndex((e) => e.id === lastSeenId)
  return idx === -1 ? CHANGELOG : CHANGELOG.slice(0, idx)
}
