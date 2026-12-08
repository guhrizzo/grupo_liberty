# Lembretes de volta do almoço

Ao salvar a saída para almoço, o liberty-sistema solicita um agendamento ao grupo-liberty. Isso cobre a batida feita no próprio liberty-sistema e a batida encaminhada pela integração do grupo-liberty. O QStash chama a rota de entrega uma vez por almoço, com novas tentativas em caso de falha transitória. Não há verificação periódica.

O almoço de Alesis dura 120 minutos e o de Jessica dura 90 minutos. O aviso é agendado para 10 minutos antes do fim. Na entrega, o grupo-liberty consulta novamente a folha compartilhada. O envio é suprimido se já houver batida de volta, se a batida de saída tiver mudado ou se o intervalo tiver terminado.

## Produção

- No grupo-liberty, configure `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY` e `QSTASH_NEXT_SIGNING_KEY`. Em `PONTO_ALMOCO_QSTASH_URL`, use a URL HTTPS completa de `/api/ponto/lembretes-almoco/entregar`. A rota valida a assinatura, o corpo e o destino da mensagem. Consulte a [documentação do QStash](https://upstash.com/docs/qstash/howto/receiving).
- No liberty-sistema, configure `PONTO_ALMOCO_AGENDAR_URL` com a URL HTTPS completa de `/api/ponto/lembretes-almoco/agendar` no grupo-liberty. Use o mesmo `PONTO_API_SECRET` já configurado nos dois projetos para a folha compartilhada.
- No grupo-liberty, gere um par VAPID com `npx web-push generate-vapid-keys` e configure `PONTO_PUSH_PUBLIC_KEY`, `PONTO_PUSH_PRIVATE_KEY` e `PONTO_PUSH_SUBJECT` (por exemplo, `mailto:responsavel@empresa.com.br`). Mantenha o mesmo par depois da ativação para preservar as inscrições. A coleção `ponto_push_almoco` deve ficar inacessível aos clientes pelas regras do Firestore.
- Publique primeiro o grupo-liberty e depois o liberty-sistema. Em cada celular, entre no grupo-liberty, abra **Bater ponto** e toque em **Ativar neste celular**. No iPhone com iOS 16.4 ou posterior, adicione o site à Tela de Início e abra pelo ícone antes de ativar. Consulte o [guia do WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).
- Valide uma saída por cada sistema e uma volta antecipada. Uma falha persistente ao publicar no QStash é registrada no liberty-sistema. A batida fica salva e o aviso daquele almoço pode não ser agendado.
