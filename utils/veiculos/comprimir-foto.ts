/** Lado maior máximo (px) e qualidade da foto enviada pelo navegador. */
export const FOTO_LADO_MAX = 1920
export const FOTO_QUALIDADE = 0.82
/** Acima disso a requisição pode ser recusada pela hospedagem (limite de ~4,5 MB por requisição). */
export const FOTO_TAMANHO_MAX_ENVIO = 4 * 1024 * 1024

const paraBlob = (canvas: HTMLCanvasElement, tipo: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, tipo, FOTO_QUALIDADE))

/**
 * Reduz a foto no próprio aparelho antes de enviar: fotos de celular chegam a 5-12 MB e estouravam o limite
 * da requisição. Corrige a rotação do EXIF, limita o lado maior e converte para WebP (ou JPEG). Se não for
 * possível reduzir, devolve o arquivo original.
 */
export async function comprimirFoto(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file
  try {
    const imagem = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const escala = Math.min(1, FOTO_LADO_MAX / Math.max(imagem.width, imagem.height))
    const largura = Math.max(1, Math.round(imagem.width * escala))
    const altura = Math.max(1, Math.round(imagem.height * escala))
    const canvas = document.createElement('canvas')
    canvas.width = largura
    canvas.height = altura
    const contexto = canvas.getContext('2d')
    if (!contexto) { imagem.close(); return file }
    contexto.drawImage(imagem, 0, 0, largura, altura)
    imagem.close()

    let blob = await paraBlob(canvas, 'image/webp')
    // Navegadores sem WebP devolvem PNG: o JPEG é bem menor.
    if (!blob || blob.type !== 'image/webp') blob = await paraBlob(canvas, 'image/jpeg')
    if (!blob || blob.size >= file.size) return file
    const extensao = blob.type === 'image/webp' ? 'webp' : 'jpg'
    return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.${extensao}`, { type: blob.type })
  } catch {
    return file
  }
}
