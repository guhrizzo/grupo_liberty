# Investimento em carros

**Equipe:** Dashboard → Investimentos → "Investimento em carros". Escolha um carro do estoque (nome e primeira foto vêm do cadastro do veículo), defina meta, aporte mínimo e os percentuais (padrão 10% na 1ª rodada, 8% nas demais, para resgate em 30 dias e na venda).

**Cliente:** Área do Cliente → Investimentos → "Invista em um carro". Informa quanto quer investir, escolhe o resgate (30 dias ou no ato da venda, ~20 dias em média) e paga pelo checkout do Mercado Pago. Precisa ter o módulo Investimentos liberado no cadastro.

## Regras
- Rodada: o primeiro aporte confirmado do investidor rende o percentual da 1ª rodada; os seguintes, o das demais. A taxa é fixada no servidor quando o pagamento é aprovado.
- Meta: o valor de aportes aguardando pagamento fica reservado por 2 horas; depois é liberado.
- Resgate em 30 dias: a equipe só consegue marcar como pago depois do vencimento. Resgate na venda: só depois de marcar o carro como vendido. O pagamento do resgate é feito pela equipe (Pix) fora do portal.
- Pagamento aprovado depois do cancelamento/expiração: o aporte aparece com alerta "devolver pelo Mercado Pago" para a equipe.
- Usa o mesmo webhook do Mercado Pago dos pacotes (referência `inv_<id>`).

Coleções: `investimentos_carros`, `investimentos_aportes`.
