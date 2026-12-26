import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { getOrders, overlayStatuses, type KitchenOrder } from '@/lib/orderStore'
import { sessionToKitchenOrder } from '@/lib/orderStripeFallback'

// Never cache this route — it must always return live data
export const dynamic = 'force-dynamic'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2026-03-25.dahlia',
})

export async function GET(req: NextRequest) {
  const pin = req.nextUrl.searchParams.get('pin')
  if (!pin || pin !== process.env.NEXT_PUBLIC_KITCHEN_PIN) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const now = Math.floor(Date.now() / 1000)
  const day = 86400
  let storeOrders: KitchenOrder[] = []
  let storeAvailable = true
  let stripeAvailable = true
  try {
    storeOrders = await getOrders()
  } catch (err) {
    storeAvailable = false
    console.error('[orders] Could not load saved orders:', err)
  }

  const storeIds = new Set(storeOrders.map(o => o.sessionId))
  const stripeOnly: KitchenOrder[] = []
  const history = []
  try {
    // Fill gaps in the same 30-day window as Redis. Only recent payments
    // may enter the live queue. Stripe cannot tell us who picked up an order.
    const sessions = await stripe.checkout.sessions.list({
      limit: 50,
      status: 'complete',
      expand: ['data.line_items'],
      created: { gte: now - (storeOrders.length < 50 ? 30 : 1) * day },
    })

    for (const s of sessions.data) {
      if (s.payment_status !== 'paid' || storeIds.has(s.id)) continue
      if (s.created >= now - day) {
        stripeOnly.push(sessionToKitchenOrder(s))
      } else if (s.metadata?.order_type === 'pickup' || s.metadata?.order_type === 'delivery') {
        // No contact details, fulfillment actions or alerts for historical payments.
        history.push({
          shortId: s.id.slice(-6).toUpperCase(),
          createdAt: s.created,
          amountTotal: s.amount_total ?? 0,
          orderType: s.metadata.order_type,
          items: sessionToKitchenOrder(s).items.map(({ name, quantity }) => ({ name, quantity })),
        })
      }
    }
  } catch (err) {
    stripeAvailable = false
    console.error('[orders] Stripe fallback fetch failed:', err)
    if (!storeAvailable) {
      return NextResponse.json({ error: 'upstream_unavailable' }, { status: 503 })
    }
  }

  if (storeAvailable && stripeOnly.length) {
    try {
      await overlayStatuses(stripeOnly)
    } catch (err) {
      storeAvailable = false
      console.error('[orders] Could not verify fallback order status:', err)
    }
  }

  const orders = [...storeOrders, ...stripeOnly].sort((a, b) => b.createdAt - a.createdAt)
  return NextResponse.json({ orders, history, storeAvailable, stripeAvailable }, {
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
