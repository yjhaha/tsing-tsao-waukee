import { NextRequest, NextResponse } from 'next/server'
import { getStoreStatus, setClosureOverride, clearClosureOverride } from '@/lib/storeStatus'

// Never cache this route — closure state must always be live
export const dynamic = 'force-dynamic'

const MAX_REASON_LENGTH = 200

export async function GET() {
  try {
    return NextResponse.json(await getStoreStatus(), { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    console.error('[store-status] Could not confirm store status:', err)
    return NextResponse.json({ error: 'status_unavailable' }, { status: 503 })
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  if (!body.pin || body.pin !== process.env.NEXT_PUBLIC_KITCHEN_PIN) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (typeof body.closed !== 'boolean') {
    return NextResponse.json({ error: 'invalid_status' }, { status: 400 })
  }
  const closed = body.closed

  let until: string | null = null
  if (closed && body.until) {
    const parsed = new Date(body.until)
    if (isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
      return NextResponse.json({ error: 'invalid_until' }, { status: 400 })
    }
    until = parsed.toISOString()
  }

  let reason: string | null = null
  if (typeof body.reason === 'string' && body.reason.trim()) {
    reason = body.reason.trim().slice(0, MAX_REASON_LENGTH)
  }

  try {
    if (closed) await setClosureOverride(reason, until)
    else await clearClosureOverride()
    return await GET()
  } catch (err) {
    console.error('[store-status] Could not save store status:', err)
    return NextResponse.json({ error: 'status_unavailable' }, { status: 503 })
  }
}
