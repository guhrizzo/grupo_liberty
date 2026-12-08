/** Celular/fixo brasileiro só com dígitos (DDD + número), sem o 55. Vazio se não for um número válido. */
export function normalizarTelefone(valor: unknown): string {
  if (typeof valor !== 'string') return ''
  let digitos = valor.replace(/\D/g, '')
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')) digitos = digitos.slice(2)
  if (!/^[1-9]{2}9?\d{8}$/.test(digitos) || digitos.length < 10 || digitos.length > 11) return ''
  return digitos
}

export const telefoneE164 = (telefone: string) => `+55${telefone}`

/** Telefone do Firebase (+55…) ou digitado pelo cliente → mesmo formato normalizado. */
export const mesmoTelefone = (a: unknown, b: unknown) => {
  const x = normalizarTelefone(a)
  return !!x && x === normalizarTelefone(b)
}
