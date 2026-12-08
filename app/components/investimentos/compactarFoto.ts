/**
 * Reduz a foto no navegador antes de enviar (o limite de corpo de uma requisição na hospedagem é pequeno,
 * e 20 fotos de celular passariam fácil). Mantém a proporção; se não conseguir, devolve a original.
 */
export async function compactarFoto(arquivo: File, ladoMax = 1280, qualidade = 0.72): Promise<File> {
  try {
    const bitmap = await createImageBitmap(arquivo, { imageOrientation: 'from-image' })
    const escala = Math.min(1, ladoMax / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * escala)
    canvas.height = Math.round(bitmap.height * escala)
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', qualidade))
    if (!blob || blob.size >= arquivo.size) return arquivo
    return new File([blob], arquivo.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' })
  } catch {
    return arquivo
  }
}

/** Compacta o conjunto e, se o total ainda for grande, tenta de novo com mais compressão. */
export async function compactarFotos(arquivos: File[], limiteTotal = 3.8 * 1024 * 1024) {
  const niveis: [number, number][] = [[1280, 0.72], [1024, 0.62], [800, 0.55]]
  let resultado = arquivos
  for (const [lado, qualidade] of niveis) {
    resultado = await Promise.all(arquivos.map((a) => compactarFoto(a, lado, qualidade)))
    if (resultado.reduce((total, f) => total + f.size, 0) <= limiteTotal) break
  }
  return resultado
}
