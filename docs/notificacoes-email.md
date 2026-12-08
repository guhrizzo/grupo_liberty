# Notificações por e-mail da Área do Cliente

Os avisos do pós-venda e das indicações usam uma fila única em `notificacoes_email` (Firestore), enviada pelo Resend.

## Como funciona

- `enfileirarNotificacao(chave, aviso)` grava o aviso e tenta enviar na hora. O id do registro vem da `chave`, então o mesmo fato (ex.: o mesmo pagamento) nunca gera dois e-mails.
- O destinatário é o e-mail do cadastro do portal, lido no momento do envio. O aviso é descartado se o acesso está inativo ou o módulo (`posVenda` ou `indicacoes`) não está liberado para o cliente.
- Falhas ficam pendentes. O cron diário `/api/cron/notificacoes` (11:00 UTC, usa `CRON_SECRET`) reenvia até 5 tentativas e também gera os lembretes de vencimento.
- Sem `RESEND_API_KEY`, nada é enviado e os avisos ficam pendentes.

## Pós-venda

| Aviso | Quando |
|---|---|
| Serviço contratado | Ativação da assinatura |
| Pagamento confirmado | Cobrança paga (só se o pagamento é recente) |
| Pagamento em atraso | Cobrança vencida (só se o vencimento é recente) |
| Cobrança ou renovação a vencer | 3 dias antes e no dia do vencimento (cron). Planos não mensais saem como renovação |
| Serviço cancelado | Cancelamento de um serviço que chegou a ser contratado |
| Andamento ou negociação | Equipe publica andamento, retorno do banco ou encaminhamento. Restrição e busca e apreensão seguem pelo alerta próprio |

Alertas do rastreamento não existem: a API do fornecedor não oferece eventos.

## Indicações

Indicação registrada, indicação convertida, indicação não aprovada, recompensa liberada e recompensa paga, sempre para o cliente indicador (módulo **Indique e ganhe** liberado).

**Convite pós-venda:** quando a operação de quitação do cliente chega à última etapa (`finalizado`), ele recebe o convite para indicar a Liberty, uma vez por veículo. Só é enviado se o módulo **Indique e ganhe** estiver liberado para ele em **Clientes do portal**.

## Não incluído

WhatsApp: não há integração de envio, apenas links.
