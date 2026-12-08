export const URL_SITE = 'https://www.grupolibertycar.com.br'

export type ConteudoEmail = {
  titulo: string
  paragrafos: string[]
  /** `caminho` é relativo ao site (ex.: /area-do-cliente/indicacoes). */
  botao?: { texto: string; caminho: string }
}

const escapar = (valor: string) =>
  valor.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

/** Só caminhos internos do site: nunca um endereço externo vindo de um dado salvo. */
export const caminhoInternoValido = (caminho: unknown): caminho is string =>
  typeof caminho === 'string' && /^\/[A-Za-z0-9\-_/]*$/.test(caminho) && !caminho.startsWith('//')

export function renderEmailNotificacao(conteudo: ConteudoEmail, assunto: string, base = URL_SITE) {
  const link = conteudo.botao && caminhoInternoValido(conteudo.botao.caminho) ? `${base}${conteudo.botao.caminho}` : null
  const texto = [
    conteudo.titulo, '', ...conteudo.paragrafos.flatMap((p) => [p, '']),
    ...(link && conteudo.botao ? [`${conteudo.botao.texto}: ${link}`, ''] : []),
    'Liberty Car · Área do Cliente',
  ].join('\n')

  const paragrafos = conteudo.paragrafos
    .map((p) => `<p style="margin:0 0 16px;color:#445874;font-size:16px;line-height:1.55">${escapar(p)}</p>`).join('')
  const botao = link && conteudo.botao
    ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin-top:8px"><tr><td bgcolor="#006fa3" style="border-radius:10px"><a href="${escapar(link)}" style="display:inline-block;padding:14px 22px;border-radius:10px;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none">${escapar(conteudo.botao.texto)}</a></td></tr></table>`
    : ''

  const html = `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapar(assunto)}</title></head>
<body style="margin:0;background:#f1f5f9;color:#14243c;font-family:Arial,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f5f9">
    <tr><td align="center" style="padding:32px 16px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #e0e8f0;border-radius:16px">
        <tr><td style="padding:24px 28px;background:#101a2c;border-radius:15px 15px 0 0;color:#ffffff;font-size:20px;font-weight:bold">Liberty Car</td></tr>
        <tr><td style="padding:32px 28px">
          <p style="margin:0 0 10px;color:#006fa3;font-size:13px;font-weight:bold">Área do Cliente</p>
          <h1 style="margin:0 0 16px;font-size:26px;line-height:1.2">${escapar(conteudo.titulo)}</h1>
          ${paragrafos}${botao}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
  return { subject: assunto, text: texto, html }
}

/** Datas AAAA-MM-DD ou ISO em dd/mm/aaaa, para os textos dos e-mails. */
export function dataBr(valor: string) {
  const [ano, mes, dia] = valor.slice(0, 10).split('-')
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : valor
}

export const moedaBr = (valor: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor)

/** Evita avisos sobre fatos antigos (por exemplo, na primeira sincronização de cobranças). */
export function dataRecente(dia: string, hoje: string, janelaDias = 10) {
  const a = Date.parse(`${dia.slice(0, 10)}T12:00:00Z`)
  const b = Date.parse(`${hoje}T12:00:00Z`)
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(b - a) <= janelaDias * 86_400_000
}
