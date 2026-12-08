# Mercado Pago — contratação de pacotes

Fluxo: o cliente escolhe o pacote na Área do Cliente, é levado ao checkout do Mercado Pago e o contrato só é ativado quando o pagamento/assinatura é confirmado (webhook ou "Conferir pagamento").

## Variáveis de ambiente (`.env.local` e Vercel)
- `MERCADOPAGO_ACCESS_TOKEN` — token de produção da aplicação.
- `MERCADOPAGO_WEBHOOK_SECRET` — assinatura secreta do webhook (painel do Mercado Pago).
- `NEXT_PUBLIC_SITE_URL` (opcional) — URL pública https usada nos retornos; padrão: site oficial.
Sem as duas primeiras, o botão de contratar responde que o pagamento online está indisponível.

## Webhook
Painel Mercado Pago → Suas integrações → Webhooks, modo produção:
- URL: `https://www.grupolibertycar.com.br/api/mercadopago/webhook`
- Eventos: Pagamentos; Planos e assinaturas (`subscription_preapproval`, `subscription_authorized_payment`).
A rota valida a assinatura HMAC (`x-signature`) e relê o estado na API antes de gravar.

## Pacotes
Segurança R$ 99/mês (assinatura) · Quitação R$ 897 à vista ou R$ 87/mês · Rastreamento R$ 47,90/mês. Valores em `utils/pos-venda/pacotes.ts`; o valor nunca vem do navegador.

## Pontos de atenção
- O e-mail do pagador da assinatura deve ser o da conta Mercado Pago dele.
- Credenciais de produção cobram de verdade: teste com o menor valor possível.
- Contratos antigos (proposta + Asaas) seguem como estão; os novos usam `contrato.mp`.
- Rastreamento: a equipe informa o identificador do rastreador no painel interno após a contratação.
