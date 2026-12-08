import { describe, expect, it } from 'vitest'
import { caminhoInternoValido, dataBr, dataRecente, moedaBr, renderEmailNotificacao } from './modelo'

describe('e-mail de notificação', () => {
  it('escapa o conteúdo e monta o botão com o endereço do site', () => {
    const { html, text, subject } = renderEmailNotificacao({
      titulo: 'Olá <b>', paragrafos: ['Valor: R$ 100 & "mais"'], botao: { texto: 'Abrir', caminho: '/area-do-cliente/indicacoes' },
    }, 'Assunto')
    expect(subject).toBe('Assunto')
    expect(html).toContain('Olá &lt;b&gt;')
    expect(html).toContain('R$ 100 &amp; &quot;mais&quot;')
    expect(html).toContain('href="https://www.grupolibertycar.com.br/area-do-cliente/indicacoes"')
    expect(text).toContain('Abrir: https://www.grupolibertycar.com.br/area-do-cliente/indicacoes')
  })

  it('não gera botão para caminho externo ou malformado', () => {
    for (const caminho of ['https://golpe.com', '//golpe.com', 'area', '/a b', '/a"onmouseover="x']) {
      expect(caminhoInternoValido(caminho)).toBe(false)
      expect(renderEmailNotificacao({ titulo: 't', paragrafos: [], botao: { texto: 'x', caminho } }, 'a').html).not.toContain('href=')
    }
  })
})

describe('apoio de textos', () => {
  it('formata data e moeda em português', () => {
    expect(dataBr('2026-11-05')).toBe('05/11/2026')
    expect(dataBr('2026-11-05T10:00:00Z')).toBe('05/11/2026')
    expect(moedaBr(1234.5).replace(/\s/g, ' ')).toBe('R$ 1.234,50')
  })

  it('considera recente só o que aconteceu perto de hoje', () => {
    expect(dataRecente('2026-11-20', '2026-11-24')).toBe(true)
    expect(dataRecente('2026-09-01', '2026-11-24')).toBe(false)
    expect(dataRecente('lixo', '2026-11-24')).toBe(false)
  })
})
