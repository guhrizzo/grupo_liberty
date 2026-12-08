import { beforeEach, describe, expect, it, vi } from 'vitest'

const fake = vi.hoisted(() => {
  const docs = new Map<string, Record<string, unknown>>()
  const enviar = vi.fn(async () => ({ error: null }))
  const cadastro = { value: { ativo: true, email: 'cliente@exemplo.com', modulos: ['posVenda'] } as Record<string, unknown> | undefined }
  const ref = (id: string) => ({
    id,
    create: async (dados: Record<string, unknown>) => {
      if (docs.has(id)) throw Object.assign(new Error('existe'), { code: 6 })
      docs.set(id, { ...dados })
    },
    get: async () => ({ data: () => docs.get(id), get: (campo: string) => docs.get(id)?.[campo] }),
    update: async (dados: Record<string, unknown>) => { docs.set(id, { ...docs.get(id), ...dados }) },
  })
  return { docs, enviar, cadastro, ref }
})

vi.mock('server-only', () => ({}))
vi.mock('resend', () => ({ Resend: class { emails = { send: fake.enviar } } }))
vi.mock('@/utils/firebase/admin', () => ({ adminDb: { collection: () => ({ doc: fake.ref }) } }))
vi.mock('@/utils/portal/acesso', () => ({
  clientesPortal: () => ({ doc: () => ({ get: async () => ({ get: () => fake.cadastro.value }) }) }),
}))

import { enfileirarNotificacao } from './fila'

const aviso = { documento: '52998224725', modulo: 'posVenda' as const, assunto: 'Teste', titulo: 'Olá', paragrafos: ['Texto'] }

describe('fila de notificações por e-mail', () => {
  beforeEach(() => {
    fake.docs.clear()
    fake.enviar.mockClear()
    fake.cadastro.value = { ativo: true, email: 'cliente@exemplo.com', modulos: ['posVenda'] }
    process.env.RESEND_API_KEY = 're_teste'
  })

  it('envia uma vez para o e-mail do cadastro e não repete o mesmo fato', async () => {
    await enfileirarNotificacao('pagamento-1', aviso)
    await enfileirarNotificacao('pagamento-1', aviso)
    expect(fake.enviar).toHaveBeenCalledTimes(1)
    expect(fake.enviar).toHaveBeenCalledWith(expect.objectContaining({ to: 'cliente@exemplo.com', subject: 'Teste' }), expect.anything())
    expect([...fake.docs.values()][0]).toMatchObject({ situacao: 'enviada' })
  })

  it('descarta quando o módulo não está liberado ou o acesso está inativo', async () => {
    fake.cadastro.value = { ativo: true, email: 'cliente@exemplo.com', modulos: ['quitacao'] }
    await enfileirarNotificacao('a', aviso)
    fake.cadastro.value = { ativo: false, email: 'cliente@exemplo.com', modulos: ['posVenda'] }
    await enfileirarNotificacao('b', aviso)
    expect(fake.enviar).not.toHaveBeenCalled()
    expect([...fake.docs.values()].map((d) => d.situacao)).toEqual(['descartada', 'descartada'])
  })

  it('mantém pendente e conta a tentativa quando o provedor falha', async () => {
    fake.enviar.mockResolvedValueOnce({ error: { message: 'falha' } } as never)
    await enfileirarNotificacao('c', aviso)
    expect([...fake.docs.values()][0]).toMatchObject({ situacao: 'pendente', tentativas: 1 })
  })

  it('não envia nada sem a chave do provedor, mas guarda o aviso para o cron', async () => {
    delete process.env.RESEND_API_KEY
    await enfileirarNotificacao('d', aviso)
    expect(fake.enviar).not.toHaveBeenCalled()
    expect([...fake.docs.values()][0]).toMatchObject({ situacao: 'pendente' })
  })
})
