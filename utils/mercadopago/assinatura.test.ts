import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { assinaturaWebhookValida } from './assinatura'

const segredo = 'segredo-de-teste'
const agora = 1_742_505_638_683
const assina = (manifesto: string) => createHmac('sha256', segredo).update(manifesto).digest('hex')

describe('assinatura do webhook do Mercado Pago', () => {
  it('aceita uma notificação assinada corretamente', () => {
    const v1 = assina('id:abc123;request-id:req-1;ts:1742505638683;')
    expect(assinaturaWebhookValida({ assinatura: `ts=1742505638683,v1=${v1}`, requestId: 'req-1', dataId: 'ABC123' }, segredo, agora)).toBe(true)
  })
  it('recusa corpo adulterado, segredo errado e assinatura ausente', () => {
    const v1 = assina('id:abc123;request-id:req-1;ts:1742505638683;')
    expect(assinaturaWebhookValida({ assinatura: `ts=1742505638683,v1=${v1}`, requestId: 'req-1', dataId: 'outro' }, segredo, agora)).toBe(false)
    expect(assinaturaWebhookValida({ assinatura: `ts=1742505638683,v1=${v1}`, requestId: 'req-1', dataId: 'abc123' }, 'errado', agora)).toBe(false)
    expect(assinaturaWebhookValida({ assinatura: null, requestId: 'req-1', dataId: 'abc123' }, segredo, agora)).toBe(false)
    expect(assinaturaWebhookValida({ assinatura: `ts=1742505638683,v1=${v1}`, requestId: 'req-1', dataId: 'abc123' }, undefined, agora)).toBe(false)
  })
  it('tira do texto assinado o que não veio e recusa notificações antigas', () => {
    const v1 = assina('id:123;ts:1742505638683;')
    expect(assinaturaWebhookValida({ assinatura: `ts=1742505638683,v1=${v1}`, requestId: null, dataId: '123' }, segredo, agora)).toBe(true)
    expect(assinaturaWebhookValida({ assinatura: `ts=1742505638683,v1=${v1}`, requestId: null, dataId: '123' }, segredo, agora + 3_600_000)).toBe(false)
  })
})
