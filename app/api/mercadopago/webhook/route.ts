import { NextResponse, type NextRequest } from 'next/server'
import { assinaturaWebhookValida } from '@/utils/mercadopago/assinatura'
import { tratarAssinaturaMP, tratarCobrancaAssinaturaMP, tratarPagamentoMP } from '@/utils/pos-venda/mercadopago'

export const dynamic = 'force-dynamic'

/** Notificações do Mercado Pago. A origem é provada pela assinatura HMAC; o estado real é sempre relido na API. */
export async function POST(request: NextRequest) {
  const segredo = process.env.MERCADOPAGO_WEBHOOK_SECRET
  if (!segredo) return NextResponse.json({ erro: 'indisponivel' }, { status: 503 })

  const corpo = (await request.json().catch(() => null)) as { type?: string; topic?: string; data?: { id?: string | number } } | null
  const url = new URL(request.url)
  const dataId = String(corpo?.data?.id ?? url.searchParams.get('data.id') ?? url.searchParams.get('id') ?? '')
  const tipo = corpo?.type ?? url.searchParams.get('type') ?? url.searchParams.get('topic') ?? ''
  if (!dataId || !/^[A-Za-z0-9_-]{1,64}$/.test(dataId)) return NextResponse.json({ erro: 'invalido' }, { status: 400 })

  const valida = assinaturaWebhookValida(
    { assinatura: request.headers.get('x-signature'), requestId: request.headers.get('x-request-id'), dataId },
    segredo,
  )
  if (!valida) return NextResponse.json({ erro: 'assinatura' }, { status: 401 })

  try {
    if (tipo === 'payment') await tratarPagamentoMP(dataId)
    else if (tipo === 'subscription_preapproval') await tratarAssinaturaMP(dataId)
    else if (tipo === 'subscription_authorized_payment') await tratarCobrancaAssinaturaMP(dataId)
    return NextResponse.json({ ok: true })
  } catch {
    // 500 faz o Mercado Pago tentar de novo.
    return NextResponse.json({ erro: 'falha' }, { status: 500 })
  }
}
