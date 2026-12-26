'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { DeliveryAddress } from '@/lib/delivery/types'
import {
  FaBell,
  FaClock,
  FaMotorcycle,
  FaShoppingBag,
  FaCheckCircle,
  FaExclamationTriangle,
  FaSun,
  FaMoon,
} from 'react-icons/fa'

// ── Types ────────────────────────────────────────────────────────────────────
interface Order {
  sessionId: string
  createdAt: number
  customerName?: string
  customerPhone?: string
  orderType: string
  status?: string
  items: OrderItem[]
  amountTotal: number
  taxTotal?: number
  scheduledFor?: string
  // Delivery fields
  deliveryAddress?: DeliveryAddress
  deliveryTrackingUrl?: string
  deliveryStatus?: string
}

interface PaymentHistory {
  shortId: string
  createdAt: number
  orderType: string
  amountTotal: number
  items: { name: string; quantity: number }[]
}

interface OrderItem {
  name: string
  quantity: number
  amount_total: number
  comment?: string
}

type OrderStatus = 'new' | 'active' | 'ready'
type Theme = 'light' | 'dark'

interface StoreStatus {
  open: boolean
  reason: string | null
  nextOpening: string | null
  override: { reason: string | null; until: string | null } | null
}

// ── Theme tokens ─────────────────────────────────────────────────────────────
// The global tailwind config overrides the `slate` palette to crimson/red for
// the customer-facing site. The kitchen UI intentionally opts out of that
// brand theming in favor of neutral, high-contrast grays so it reads at a
// glance on a busy line. We use Tailwind's default `zinc` palette (untouched
// by the global override) for pure charcoal/white surfaces.
function tokens(theme: Theme) {
  if (theme === 'light') {
    return {
      page: 'bg-white text-zinc-900',
      topBar: 'bg-white/95 border-zinc-200',
      heading: 'text-zinc-900',
      muted: 'text-zinc-500',
      subtle: 'text-zinc-400',
      hint: 'text-zinc-600',
      card: 'bg-white border-zinc-200 shadow-sm',
      cardNew: 'bg-white border-amber-500 shadow-md',
      cardReady: 'bg-zinc-50 border-zinc-200 opacity-70',
      cardTitle: 'text-zinc-900',
      itemText: 'text-zinc-800',
      itemPrice: 'text-zinc-500',
      dropoffBox: 'bg-zinc-100 text-zinc-700',
      dropoffLabel: 'text-zinc-500',
      accent: 'text-amber-600',
      accentInactive: 'text-zinc-400',
      badgeNew: 'bg-amber-500 text-white',
      badgeReady: 'bg-green-600 text-white',
      badgeActiveCount: 'bg-amber-500 text-white',
      badgeDeliveryCount: 'bg-amber-500 text-white',
      badgePickupCount: 'bg-zinc-200 text-zinc-800',
      badgeDelivery: 'bg-amber-100 text-amber-800',
      badgePickup: 'bg-zinc-100 text-zinc-700',
      btnReady: 'bg-green-600 hover:bg-green-700 text-white',
      btnReopen: 'bg-zinc-200 hover:bg-zinc-300 text-zinc-800',
      overdue: 'text-red-600',
      errorText: 'text-red-600',
      pinInput: 'bg-white text-zinc-900 border-zinc-300',
      pinFocus: 'focus:border-amber-500',
      pinError: 'border-red-500',
      toggle: 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border-zinc-200',
      completedLabel: 'text-zinc-500',
    }
  }
  // dark / charcoal
  return {
    page: 'bg-zinc-950 text-white',
    topBar: 'bg-zinc-900/95 border-zinc-800',
    heading: 'text-white',
    muted: 'text-zinc-400',
    subtle: 'text-zinc-500',
    hint: 'text-zinc-400',
    card: 'bg-zinc-800 border-zinc-700',
    cardNew: 'bg-zinc-800 border-amber-400',
    cardReady: 'bg-zinc-900 border-zinc-800 opacity-60',
    cardTitle: 'text-white',
    itemText: 'text-zinc-200',
    itemPrice: 'text-zinc-500',
    dropoffBox: 'bg-zinc-900/60 text-zinc-300',
    dropoffLabel: 'text-zinc-500',
    accent: 'text-amber-400',
    accentInactive: 'text-zinc-500',
    badgeNew: 'bg-amber-400 text-zinc-900',
    badgeReady: 'bg-green-700 text-green-100',
    badgeActiveCount: 'bg-amber-400 text-zinc-900',
    badgeDeliveryCount: 'bg-amber-400 text-zinc-900',
    badgePickupCount: 'bg-zinc-700 text-zinc-200',
    badgeDelivery: 'bg-amber-400/15 text-amber-300',
    badgePickup: 'bg-zinc-700 text-zinc-300',
    btnReady: 'bg-green-600 hover:bg-green-500 text-white',
    btnReopen: 'bg-zinc-700 hover:bg-zinc-600 text-zinc-200',
    overdue: 'text-red-400',
    errorText: 'text-red-400',
    pinInput: 'bg-zinc-800 text-white border-zinc-600',
    pinFocus: 'focus:border-amber-400',
    pinError: 'border-red-500',
    toggle: 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border-zinc-700',
    completedLabel: 'text-zinc-500',
  }
}

// ── Delivery status display config ───────────────────────────────────────────
function deliveryStatusConfig(theme: Theme): Record<string, { label: string; icon: JSX.Element; color: string }> {
  if (theme === 'light') {
    return {
      created:         { label: 'Awaiting driver',  icon: <FaClock />,                color: 'bg-zinc-200 text-zinc-800' },
      driver_assigned: { label: 'Driver assigned',  icon: <FaMotorcycle />,           color: 'bg-amber-500 text-white' },
      picked_up:       { label: 'Picked up',        icon: <FaShoppingBag />,          color: 'bg-amber-200 text-amber-900' },
      delivered:       { label: 'Delivered',        icon: <FaCheckCircle />,          color: 'bg-green-100 text-green-800' },
      cancelled:       { label: 'Cancelled',        icon: <FaExclamationTriangle />,  color: 'bg-red-100 text-red-800' },
      failed:          { label: 'Failed',           icon: <FaExclamationTriangle />,  color: 'bg-red-100 text-red-800' },
    }
  }
  return {
    created:         { label: 'Awaiting driver',  icon: <FaClock />,                color: 'bg-zinc-700 text-zinc-200' },
    driver_assigned: { label: 'Driver assigned',  icon: <FaMotorcycle />,           color: 'bg-amber-400 text-zinc-900' },
    picked_up:       { label: 'Picked up',        icon: <FaShoppingBag />,          color: 'bg-amber-700 text-amber-100' },
    delivered:       { label: 'Delivered',        icon: <FaCheckCircle />,          color: 'bg-green-700 text-green-100' },
    cancelled:       { label: 'Cancelled',        icon: <FaExclamationTriangle />,  color: 'bg-red-700 text-red-100' },
    failed:          { label: 'Failed',           icon: <FaExclamationTriangle />,  color: 'bg-red-700 text-red-100' },
  }
}

// ── Audio chime ──────────────────────────────────────────────────────────────
// AudioContext must be created (and resumed) inside a user gesture on mobile
// browsers. We create it once on the PIN submit or first tap, then reuse it.
let _audioCtx: AudioContext | null = null
let _audioResumeListenerAdded = false

function unlockAudio() {
  try {
    if (!_audioCtx) {
      _audioCtx = new AudioContext()
      // iOS Safari / Android Chrome require a silent buffer to fully unlock
      const buf = _audioCtx.createBuffer(1, 1, 22050)
      const src = _audioCtx.createBufferSource()
      src.buffer = buf
      src.connect(_audioCtx.destination)
      src.start(0)
    }
    if (_audioCtx.state === 'suspended') _audioCtx.resume()
    // Android Chrome suspends AudioContext when screen goes off or page is hidden.
    // Resume it automatically whenever the page becomes visible again.
    if (!_audioResumeListenerAdded) {
      _audioResumeListenerAdded = true
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && _audioCtx?.state === 'suspended') {
          _audioCtx.resume().catch(() => {})
        }
      })
    }
  } catch { /* unavailable */ }
}

// 4 waves of 4-note ascending chime, ~4.5 s total — loud enough to be heard from the back
function playChime() {
  const ctx = _audioCtx
  if (!ctx) return
  const doPlay = () => {
    try {
      const noteFreqs = [880, 1100, 1320, 1760]
      const noteGap = 0.15      // seconds between notes within a wave
      const noteDuration = 0.5  // sustain of each note
      const waveGap = 1.1       // seconds between waves (note: not silence — waves overlap slightly)
      const waves = 4           // 4 × 1.1 s + last wave ≈ 4.6 s total

      for (let w = 0; w < waves; w++) {
        noteFreqs.forEach((freq, i) => {
          const osc = ctx.createOscillator()
          const gain = ctx.createGain()
          osc.connect(gain)
          gain.connect(ctx.destination)
          osc.type = 'sine'
          osc.frequency.value = freq
          const t = ctx.currentTime + w * waveGap + i * noteGap
          gain.gain.setValueAtTime(0, t)
          gain.gain.linearRampToValueAtTime(0.9, t + 0.03)
          gain.gain.exponentialRampToValueAtTime(0.001, t + noteDuration)
          osc.start(t)
          osc.stop(t + noteDuration)
        })
      }
    } catch { /* silently ignore */ }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().then(doPlay).catch(() => {})
  } else {
    doPlay()
  }
}

// ── Browser Notifications ─────────────────────────────────────────────────────
// Shows a system notification (appears on lock screen on Android Chrome).
// Permission must be requested inside a user gesture.
function requestNotificationPermission() {
  if (typeof Notification === 'undefined') return
  if (Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {})
  }
}

function showOrderNotification(count: number) {
  if (typeof Notification === 'undefined') return
  if (Notification.permission !== 'granted') return
  try {
    new Notification(count === 1 ? '🔔 New Order!' : `🔔 ${count} New Orders!`, {
      body: count === 1
        ? 'A new order is waiting in the kitchen.'
        : `${count} new orders are waiting in the kitchen.`,
      icon: '/favicon.ico',
      tag: 'new-order',          // replaces previous notification instead of stacking
      requireInteraction: true,  // stays visible until staff taps it
    })
  } catch { /* unavailable */ }
}

// ── Helpers ──────────────────────────────────────────────────────────────────
const OVERDUE_MINUTES = 25

function timeAgo(unix: number): string {
  const secs = Math.floor(Date.now() / 1000) - unix
  if (secs < 60) return `${secs}s ago`
  const mins = Math.floor(secs / 60)
  if (mins < 60) return `${mins}m ago`
  return `${Math.floor(mins / 60)}h ${mins % 60}m ago`
}

function isOverdue(unix: number): boolean {
  const mins = Math.floor((Date.now() / 1000 - unix) / 60)
  return mins >= OVERDUE_MINUTES
}

function fmt(cents: number) {
  return `$${(cents / 100).toFixed(2)}`
}

// Slow-poll windows in America/Chicago time (start hour inclusive, end exclusive).
// Used to reduce Upstash Redis request volume during predictable lulls.
const SLOW_POLL_WINDOWS_CT: Array<readonly [number, number]> = [
  [14, 16], // 2pm–4pm CT
]
const FAST_POLL_MS = 10_000
const SLOW_POLL_MS = 25_000

function getPollIntervalMs(): number {
  const ctHour = parseInt(
    new Date().toLocaleString('en-US', {
      timeZone: 'America/Chicago',
      hour: 'numeric',
      hour12: false,
    }),
    10,
  )
  // Keep checking for scheduled orders overnight without running at rush-hour speed.
  if (ctHour >= 22 || ctHour < 10) return 60_000
  const inSlowWindow = SLOW_POLL_WINDOWS_CT.some(([start, end]) => ctHour >= start && ctHour < end)
  return inSlowWindow ? SLOW_POLL_MS : FAST_POLL_MS
}

const PIN = process.env.NEXT_PUBLIC_KITCHEN_PIN ?? '0000'

// ── Theme storage ────────────────────────────────────────────────────────────
const THEME_KEY = 'kitchen_theme'

function loadTheme(): Theme {
  if (typeof window === 'undefined') return 'dark'
  try {
    const raw = localStorage.getItem(THEME_KEY)
    return raw === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

function saveTheme(theme: Theme) {
  try { localStorage.setItem(THEME_KEY, theme) } catch { /* ignore */ }
}

// ── Theme Toggle ─────────────────────────────────────────────────────────────
function ThemeToggle({ theme, onToggle }: { theme: Theme; onToggle: () => void }) {
  const t = tokens(theme)
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors ${t.toggle}`}
    >
      {theme === 'dark' ? <FaSun className="w-4 h-4" /> : <FaMoon className="w-4 h-4" />}
    </button>
  )
}

// ── PIN Gate ─────────────────────────────────────────────────────────────────
function PinGate({
  theme,
  onToggleTheme,
  onUnlock,
}: {
  theme: Theme
  onToggleTheme: () => void
  onUnlock: () => void
}) {
  const t = tokens(theme)
  const [digits, setDigits] = useState(['', '', '', ''])
  const [error, setError] = useState(false)
  const refs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ]

  useEffect(() => { refs[0].current?.focus() }, [])

  function handleDigit(i: number, val: string) {
    if (!/^\d?$/.test(val)) return
    const next = [...digits]
    next[i] = val.slice(-1)
    setDigits(next)
    setError(false)
    if (val && i < 3) refs[i + 1].current?.focus()
    if (val && i === 3) {
      const pin = [...next.slice(0, 3), val.slice(-1)].join('')
      if (pin === PIN) {
        unlockAudio() // must run inside this user-gesture handler
        requestNotificationPermission()
        sessionStorage.setItem('kitchen_auth', '1')
        onUnlock()
      } else {
        setError(true)
        setDigits(['', '', '', ''])
        setTimeout(() => refs[0].current?.focus(), 50)
      }
    }
  }

  function handleKey(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      refs[i - 1].current?.focus()
    }
  }

  return (
    <div className={`min-h-screen flex flex-col items-center justify-center gap-8 relative ${t.page}`}>
      <div className="absolute top-4 right-4">
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>
      <h1 className={`font-display italic text-4xl ${t.heading}`}>Kitchen Display</h1>
      <p className={`text-sm ${t.muted}`}>Enter your 4-digit PIN</p>
      <div className="flex gap-4">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={refs[i]}
            type="password"
            inputMode="numeric"
            maxLength={1}
            value={d}
            onChange={e => handleDigit(i, e.target.value)}
            onKeyDown={e => handleKey(i, e)}
            className={`w-14 h-16 text-center text-2xl font-bold rounded-xl border-2 outline-none transition-colors ${t.pinInput} ${
              error ? t.pinError : t.pinFocus
            }`}
          />
        ))}
      </div>
      {error && <p className={`text-sm ${t.errorText}`}>Incorrect PIN</p>}
    </div>
  )
}

// ── Delivery Status Badge ─────────────────────────────────────────────────────
function DeliveryStatusBadge({
  theme,
  status,
  trackingUrl,
}: {
  theme: Theme
  status?: string
  trackingUrl?: string
}) {
  const t = tokens(theme)
  const statusMap = deliveryStatusConfig(theme)
  const config = status ? statusMap[status] : statusMap.created

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${config.color}`}>
        <span>{config.icon}</span>
        {config.label}
      </span>
      {trackingUrl && (
        <a
          href={trackingUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`text-[10px] font-bold underline transition-colors ${t.accent} hover:opacity-80`}
          onClick={e => e.stopPropagation()}
        >
          Track driver →
        </a>
      )}
    </div>
  )
}

// ── Order Card ────────────────────────────────────────────────────────────────
function OrderCard({
  theme,
  order,
  status,
  onMarkReady,
  onMarkActive,
}: {
  theme: Theme
  order: Order
  status: OrderStatus
  onMarkReady: () => void
  onMarkActive: () => void
}) {
  const t = tokens(theme)
  const [, forceUpdate] = useState(0)
  useEffect(() => {
    const tick = setInterval(() => forceUpdate(n => n + 1), 30_000)
    return () => clearInterval(tick)
  }, [])

  const shortId = order.sessionId.slice(-6).toUpperCase()
  const isDelivery = order.orderType === 'delivery'

  const cardSurface =
    status === 'new'
      ? t.cardNew
      : status === 'ready'
      ? t.cardReady
      : t.card

  return (
    <div className={`rounded-2xl border flex flex-col gap-3 p-4 transition-colors ${cardSurface}`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`font-bold text-lg ${t.cardTitle}`}>#{shortId}</span>
            {status === 'new' && (
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide ${t.badgeNew}`}>
                New
              </span>
            )}
            {status === 'ready' && (
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide ${t.badgeReady}`}>
                Ready
              </span>
            )}
            {/* Delivery/Pickup badge */}
            <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide ${
              isDelivery ? t.badgeDelivery : t.badgePickup
            }`}>
              {isDelivery ? <><FaMotorcycle /> Delivery</> : <><FaShoppingBag /> Pickup</>}
            </span>
            {/* Scheduled badge */}
            {order.scheduledFor && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide bg-blue-500/20 text-blue-400 border border-blue-500/30">
                ⏰ Scheduled
              </span>
            )}
          </div>
          {status !== 'ready' && isOverdue(order.createdAt) ? (
            <p className={`text-xs mt-0.5 flex items-center gap-1 ${t.overdue}`}>
              <svg xmlns="http://www.w3.org/2000/svg" className="inline w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <polyline points="12 6 12 12 16 14"/>
              </svg>
              {timeAgo(order.createdAt)}
            </p>
          ) : (
            <p className={`text-xs mt-0.5 ${t.muted}`}>{timeAgo(order.createdAt)}</p>
          )}
          {order.scheduledFor && (
            <p className="text-xs mt-0.5 font-semibold text-blue-400">
              For: {new Date(order.scheduledFor).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })}
            </p>
          )}
        </div>
        <div className="text-right shrink-0">
          <p className={`font-bold ${t.cardTitle}`}>{fmt(order.amountTotal)}</p>
        </div>
      </div>

      {/* Delivery status */}
      {isDelivery && (
        <DeliveryStatusBadge
          theme={theme}
          status={order.deliveryStatus}
          trackingUrl={order.deliveryTrackingUrl}
        />
      )}

      {/* Delivery address */}
      {isDelivery && order.deliveryAddress && (
        <div className={`text-xs rounded-lg px-3 py-2 ${t.dropoffBox}`}>
          <p className={`font-medium mb-0.5 uppercase tracking-wide text-[10px] ${t.dropoffLabel}`}>Drop off</p>
          <p>
            {order.deliveryAddress.street}
            {order.deliveryAddress.unit ? ` #${order.deliveryAddress.unit}` : ''},&nbsp;
            {order.deliveryAddress.city}, {order.deliveryAddress.state} {order.deliveryAddress.zip}
          </p>
        </div>
      )}

      {/* Customer info */}
      {(order.customerName || order.customerPhone) && (
        <div className="text-sm">
          {order.customerName && <p className={`font-medium ${t.cardTitle}`}>{order.customerName}</p>}
          {order.customerPhone && (
            <a
              href={`tel:${order.customerPhone}`}
              className={`font-medium ${status !== 'ready' ? t.accent : t.accentInactive}`}
            >
              {order.customerPhone}
            </a>
          )}
        </div>
      )}

      {/* Items */}
      <ul className="space-y-1">
        {order.items.map((item, i) => (
          <li key={i} className="flex items-start justify-between gap-2">
            <span className={`text-sm ${t.itemText}`}>
              <span className={`font-bold mr-1.5 ${t.accent}`}>{item.quantity}×</span>
              {item.name}
              {item.comment && (
                <span className={`block text-xs italic ml-5 ${t.muted}`}>✎ {item.comment}</span>
              )}
            </span>
            <span className={`text-xs tabular-nums shrink-0 mt-0.5 ${t.itemPrice}`}>{fmt(item.amount_total)}</span>
          </li>
        ))}
        {order.taxTotal ? (
          <li className="flex items-baseline justify-between gap-2 border-t border-zinc-200/60 dark:border-zinc-700/60 pt-1 mt-1">
            <span className={`text-xs ${t.muted}`}>Tax</span>
            <span className={`text-xs tabular-nums shrink-0 ${t.muted}`}>{fmt(order.taxTotal)}</span>
          </li>
        ) : null}
      </ul>

      {/* Actions */}
      {status !== 'ready' ? (
        <button
          type="button"
          onClick={onMarkReady}
          className={`mt-1 w-full py-2.5 rounded-xl font-semibold text-sm transition-colors active:scale-95 ${t.btnReady}`}
        >
          {isDelivery ? 'Ready for Pickup by Driver' : 'Mark Ready'}
        </button>
      ) : (
        <button
          type="button"
          onClick={onMarkActive}
          className={`mt-1 w-full py-2.5 rounded-xl font-semibold text-sm transition-colors ${t.btnReopen}`}
        >
          Reopen
        </button>
      )}
    </div>
  )
}


// ── Store Status Panel ───────────────────────────────────────────────────────
function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
  })
}

function StoreStatusPanel({
  theme,
  status,
  busy,
  error,
  onRetry,
  onCloseToday,
  onCloseCustom,
  onReopen,
}: {
  theme: Theme
  status: StoreStatus | null
  busy: boolean
  error: string | null
  onRetry: () => void
  onCloseToday: () => void
  onCloseCustom: (reason: string, until: string) => void
  onReopen: () => void
}) {
  const t = tokens(theme)
  const [expanded, setExpanded] = useState(false)
  const [reason, setReason] = useState('')
  const [until, setUntil] = useState('')

  if (!status) {
    return (
      <div className={`mx-4 mt-3 rounded-xl border px-4 py-3 flex items-center justify-between gap-3 ${t.card}`}>
        <div role="status">
          <p className={`text-sm font-semibold ${t.cardTitle}`}>{error ? 'Store status unavailable' : 'Checking store status…'}</p>
          {error && <p className={`text-sm ${t.errorText}`}>{error}</p>}
        </div>
        {error && <button type="button" onClick={onRetry} disabled={busy}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${t.btnReopen}`}>Retry</button>}
      </div>
    )
  }

  const isOverride = !!status.override

  return (
    <div className={`mx-4 mt-3 rounded-xl border px-4 py-3 ${t.card}`}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <span className={`inline-flex rounded-full h-2.5 w-2.5 shrink-0 ${status.open ? 'bg-green-500' : 'bg-red-500'}`} />
          <div>
            <p className={`text-sm font-semibold ${t.cardTitle}`}>
              {status.open ? 'Open' : isOverride ? 'Closed — Manual Override' : 'Closed (outside hours)'}
            </p>
            {isOverride && (
              <p className={`text-xs ${t.muted}`}>
                {status.reason ? status.reason : 'No reason given'}
                {' — '}
                {status.nextOpening ? `reopens ${fmtDateTime(status.nextOpening)}` : 'reopens only when manually reopened'}
              </p>
            )}
          </div>
        </div>

        {isOverride ? (
          <button
            type="button"
            onClick={onReopen}
            disabled={busy}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 ${t.btnReady}`}
          >
            Reopen Store
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCloseToday}
              disabled={busy}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white transition-colors disabled:opacity-50"
            >
              Close for Today
            </button>
            <button
              type="button"
              onClick={() => setExpanded(e => !e)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${t.toggle}`}
            >
              {expanded ? 'Cancel' : 'Custom…'}
            </button>
          </div>
        )}
      </div>

      {!isOverride && expanded && (
        <div className="mt-3 flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="Reason (optional, shown to customers)"
            value={reason}
            onChange={e => setReason(e.target.value)}
            maxLength={200}
            className={`flex-1 px-3 py-2 rounded-lg text-sm border outline-none ${t.pinInput} ${t.pinFocus}`}
          />
          <input
            type="datetime-local"
            value={until}
            onChange={e => setUntil(e.target.value)}
            title="Auto-reopen at (optional — leave blank to reopen manually)"
            className={`px-3 py-2 rounded-lg text-sm border outline-none ${t.pinInput} ${t.pinFocus}`}
          />
          <button
            type="button"
            onClick={() => { onCloseCustom(reason, until); setExpanded(false); setReason(''); setUntil('') }}
            disabled={busy}
            className="px-3 py-2 rounded-lg text-sm font-semibold bg-red-600 hover:bg-red-700 text-white transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            Confirm Closure
          </button>
        </div>
      )}

      {error && <p className={`text-xs mt-2 ${t.errorText}`}>{error}</p>}
    </div>
  )
}

// ── Kitchen Display ───────────────────────────────────────────────────────────
function KitchenDisplay({
  theme,
  onToggleTheme,
}: {
  theme: Theme
  onToggleTheme: () => void
}) {
  const t = tokens(theme)
  const [orders, setOrders] = useState<Order[]>([])
  const [history, setHistory] = useState<PaymentHistory[]>([])
  const [orderWarning, setOrderWarning] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const statusRequest = useRef(0)
  const saving = useRef(false)
  const lastStatusCheck = useRef(0)
  // Optimistic overrides — applied immediately on button tap, cleared on next poll
  const [overrides, setOverrides] = useState<Record<string, OrderStatus>>({})
  const [storeStatus, setStoreStatus] = useState<StoreStatus | null>(null)
  const [storeStatusBusy, setStoreStatusBusy] = useState(false)
  const [storeStatusError, setStoreStatusError] = useState<string | null>(null)
  const [countdown, setCountdown] = useState(() => getPollIntervalMs() / 1000)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  // Tracks orders that arrived while the staff was away from the screen
  const [missedCount, setMissedCount] = useState(0)
  const knownIds = useRef<Set<string>>(new Set())
  const firstLoad = useRef(true)
  const countdownRef = useRef(getPollIntervalMs() / 1000)
  const pageVisibleRef = useRef(true)

  const fetchOrders = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders?pin=${encodeURIComponent(PIN)}`, { cache: 'no-store' })
      if (!res.ok) throw new Error('Orders unavailable')
      const { orders: fetched, history: payments, storeAvailable, stripeAvailable }: {
        orders: Order[]
        history: PaymentHistory[]
        storeAvailable: boolean
        stripeAvailable: boolean
      } = await res.json()
      setOrderWarning(!storeAvailable
        ? 'Saved order statuses may be missing. Check recent Stripe payments against prepared tickets before making food.'
        : !stripeAvailable ? 'Stripe is unavailable. Some paid orders may be missing.' : null)
      if (stripeAvailable && payments) setHistory(payments)

      const newOnes: string[] = []
      fetched.forEach(o => {
        if (!knownIds.current.has(o.sessionId)) {
          knownIds.current.add(o.sessionId)
          // Only alert for genuinely new orders (not already-ready ones loaded on first poll)
          if (!firstLoad.current && o.status !== 'ready' && o.createdAt >= Date.now() / 1000 - 86400) {
            newOnes.push(o.sessionId)
          }
        }
      })

      if (newOnes.length > 0) {
        playChime()
        showOrderNotification(newOnes.length)
        // If staff isn't looking at the screen, count the missed orders so we
        // can show the banner when they return
        if (!pageVisibleRef.current) {
          setMissedCount(prev => prev + newOnes.length)
        }
      }

      // A Stripe payment has no kitchen status. Keep the last confirmed state
      // during an outage so completed tickets do not return to the active queue.
      setOrders(previous => {
        if (storeAvailable && stripeAvailable) return fetched
        const byId = new Map(previous.map(o => [o.sessionId, o]))
        for (const order of fetched) {
          if (storeAvailable || !byId.has(order.sessionId)) byId.set(order.sessionId, order)
        }
        return Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt)
      })
      // Clear optimistic overrides — Redis is now the source of truth
      setOverrides({})
      setLastUpdated(new Date())
      firstLoad.current = false
    } catch {
      setOrderWarning('Orders could not refresh. Check Stripe for recent payments. Retrying automatically.')
    }
  }, [])

  const fetchStoreStatus = useCallback(async () => {
    if (saving.current) return
    const request = ++statusRequest.current
    try {
      const res = await fetch('/api/store-status', { cache: 'no-store' })
      if (!res.ok) throw new Error('Status unavailable')
      const data = await res.json()
      if (request !== statusRequest.current) return
      setStoreStatus(data)
      setStoreStatusError(null)
      lastStatusCheck.current = Date.now()
    } catch {
      if (request !== statusRequest.current) return
      setStoreStatus(null)
      setStoreStatusError('Cannot verify whether orders are enabled. Retrying automatically.')
    }
  }, [])

  async function postStoreStatus(body: Record<string, unknown>) {
    saving.current = true
    ++statusRequest.current
    setStoreStatusBusy(true)
    setStoreStatusError(null)
    try {
      const res = await fetch('/api/store-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: PIN, ...body }),
      })
      const data = await res.json()
      if (data.error === 'invalid_until') {
        setStoreStatusError('Reopen time must be in the future.')
        return
      }
      if (!res.ok) throw new Error('Status update failed')
      setStoreStatus(data)
      lastStatusCheck.current = Date.now()
    } catch {
      setStoreStatus(null)
      setStoreStatusError('Could not confirm the change. Retry to check the current status.')
      lastStatusCheck.current = 0
    } finally {
      saving.current = false
      setStoreStatusBusy(false)
    }
  }

  const closeForToday = useCallback(() => postStoreStatus({ closed: true }), [])
  const closeCustom = useCallback((reason: string, until: string) => {
    postStoreStatus({
      closed: true,
      ...(reason.trim() ? { reason: reason.trim() } : {}),
      ...(until ? { until: new Date(until).toISOString() } : {}),
    })
  }, [])
  const reopenStore = useCallback(() => postStoreStatus({ closed: false }), [])

  // Initial fetch + polling. We use a recursive setTimeout (not setInterval)
  // because the poll interval changes dynamically by time of day.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let cancelled = false

    const tick = async () => {
      // Status is refreshed immediately on edits. Avoid a separate Redis
      // read on every order poll when nothing has changed.
      await Promise.all([fetchOrders(), Date.now() - lastStatusCheck.current >= 60_000 && fetchStoreStatus()])
      if (cancelled) return
      const interval = getPollIntervalMs()
      countdownRef.current = interval / 1000
      setCountdown(countdownRef.current)
      timer = setTimeout(tick, interval)
    }
    tick()

    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [fetchOrders, fetchStoreStatus])

  // Countdown ticker
  useEffect(() => {
    const tick = setInterval(() => {
      countdownRef.current = Math.max(0, countdownRef.current - 1)
      setCountdown(countdownRef.current)
    }, 1000)
    return () => clearInterval(tick)
  }, [])

  // Track whether the kitchen screen is visible so we know when orders were "missed"
  useEffect(() => {
    pageVisibleRef.current = !document.hidden
    const handler = () => { pageVisibleRef.current = !document.hidden }
    document.addEventListener('visibilitychange', handler)
    return () => document.removeEventListener('visibilitychange', handler)
  }, [])

  function getStatus(id: string): OrderStatus {
    if (overrides[id]) return overrides[id]
    return (orders.find(o => o.sessionId === id)?.status ?? 'active') as OrderStatus
  }

  // Roll back the optimistic override for one order. Used when the API call
  // didn't persist — without this, the card would briefly look like it updated
  // and then flip back on the next poll, looking like nothing happened.
  function clearOverride(id: string) {
    setActionError('Could not save the order status. Check the ticket and try again.')
    setOverrides(prev => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  async function markReady(id: string) {
    setActionError(null)
    setOverrides(prev => ({ ...prev, [id]: 'ready' }))
    try {
      const res = await fetch(`/api/orders/${id}/ready`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: PIN }),
      })
      if (!res.ok) {
        console.error(`[kitchen] markReady ${id} failed: ${res.status}`)
        clearOverride(id)
      }
    } catch (err) {
      console.error(`[kitchen] markReady ${id} network error:`, err)
      clearOverride(id)
    }
  }

  async function markActive(id: string) {
    setActionError(null)
    setOverrides(prev => ({ ...prev, [id]: 'active' }))
    try {
      const res = await fetch(`/api/orders/${id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: PIN, status: 'active' }),
      })
      if (!res.ok) {
        console.error(`[kitchen] markActive ${id} failed: ${res.status}`)
        clearOverride(id)
      }
    } catch (err) {
      console.error(`[kitchen] markActive ${id} network error:`, err)
      clearOverride(id)
    }
  }

  // The last good kitchen snapshot can overlap the payment fallback.
  const tickets = new Set(orders.map(o => o.sessionId.slice(-6).toUpperCase() + o.createdAt))
  const historyOnly = history.filter(h => !tickets.has(h.shortId + h.createdAt))
  const active = orders.filter(o => getStatus(o.sessionId) !== 'ready')
  const done = orders.filter(o => getStatus(o.sessionId) === 'ready')
  const deliveryCount = active.filter(o => o.orderType === 'delivery').length
  const pickupCount = active.filter(o => o.orderType !== 'delivery').length

  return (
    <div className={`min-h-screen ${t.page}`}>
      {/* Missed-orders banner — shown when orders arrived while staff was away */}
      {missedCount > 0 && (
        <div className="sticky top-0 z-20 bg-orange-500 text-white px-4 py-3 flex items-center justify-between gap-3 animate-pulse">
          <div className="flex items-center gap-2 font-bold">
            <FaBell className="text-lg flex-shrink-0" />
            <span>
              {missedCount === 1
                ? '1 new order arrived while you were away'
                : `${missedCount} new orders arrived while you were away`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMissedCount(0)}
            className="text-white/80 hover:text-white text-sm underline flex-shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}
      {/* Top bar */}
      <div className={`sticky top-0 z-10 backdrop-blur border-b px-4 py-3 flex items-center justify-between gap-3 ${t.topBar}`}>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className={`font-display italic text-xl ${t.heading}`}>Kitchen Display</h1>
          {active.length > 0 && (
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${t.badgeActiveCount}`}>
              {active.length} active
            </span>
          )}
          {deliveryCount > 0 && (
            <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full ${t.badgeDeliveryCount}`}>
              <FaMotorcycle /> {deliveryCount} delivery
            </span>
          )}
          {pickupCount > 0 && (
            <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full ${t.badgePickupCount}`}>
              <FaShoppingBag /> {pickupCount} pickup
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <div className={`text-xs text-right ${t.subtle}`}>
            <p>Refreshing in {countdown}s</p>
            {lastUpdated && <p>Updated {lastUpdated.toLocaleTimeString()}</p>}
          </div>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
      </div>

      <StoreStatusPanel
        theme={theme}
        status={storeStatus}
        busy={storeStatusBusy}
        error={storeStatusError}
        onRetry={fetchStoreStatus}
        onCloseToday={closeForToday}
        onCloseCustom={closeCustom}
        onReopen={reopenStore}
      />

      <div className="p-4 max-w-5xl mx-auto">
        {orderWarning && <p role="alert" className={`mb-4 text-sm font-medium ${t.errorText}`}>{orderWarning}</p>}
        {actionError && <p role="alert" className={`mb-4 text-sm font-medium ${t.errorText}`}>{actionError}</p>}
        {!lastUpdated && !orderWarning && <p role="status">Loading orders…</p>}
        {lastUpdated && !orderWarning && !orders.length && !history.length && (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <p className={`text-lg ${t.muted}`}>No recent orders</p>
            <p className={`text-sm ${t.subtle}`}>Orders will appear here automatically</p>
          </div>
        )}

        {active.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-8">
            {active.map(o => (
              <OrderCard
                key={o.sessionId}
                theme={theme}
                order={o}
                status={getStatus(o.sessionId)}
                onMarkReady={() => markReady(o.sessionId)}
                onMarkActive={() => markActive(o.sessionId)}
              />
            ))}
          </div>
        )}

        {done.length > 0 && (
          <>
            <p className={`text-xs font-semibold uppercase tracking-widest mb-3 ${t.completedLabel}`}>
              Completed ({done.length})
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {done.map(o => (
                <OrderCard
                  key={o.sessionId}
                  theme={theme}
                  order={o}
                  status="ready"
                  onMarkReady={() => markReady(o.sessionId)}
                  onMarkActive={() => markActive(o.sessionId)}
                />
              ))}
            </div>
          </>
        )}

        {historyOnly.length > 0 && (
          <section className="mt-6">
            <h2 className={`text-xs font-semibold uppercase tracking-widest ${t.completedLabel}`}>Payment history ({historyOnly.length})</h2>
            <p className={`text-sm mt-1 mb-3 ${t.muted}`}>Older paid orders without a saved kitchen ticket. Pickup status is unknown.</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {historyOnly.map(h => (
                <div key={h.shortId + h.createdAt} className={`rounded-xl border p-4 text-sm ${t.card}`}>
                  <div className="flex justify-between gap-2 font-semibold">
                    <span>#{h.shortId} · {h.orderType}</span><span>{fmt(h.amountTotal)}</span>
                  </div>
                  <p className={`mb-2 ${t.muted}`}>{fmtDateTime(new Date(h.createdAt * 1000).toISOString())}</p>
                  {h.items.map((item, i) => <p key={i}>{item.quantity}× {item.name}</p>)}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function KitchenPage() {
  const [unlocked, setUnlocked] = useState(false)
  const [theme, setTheme] = useState<Theme>('dark')

  // Hydrate theme + auth from storage on mount
  useEffect(() => {
    setTheme(loadTheme())
    if (sessionStorage.getItem('kitchen_auth') === '1') setUnlocked(true)
  }, [])

  // When already authenticated (sessionStorage bypass), there is no PIN submit
  // to unlock the AudioContext. Register a one-time pointer listener so the
  // first tap on the kitchen screen unlocks audio instead.
  useEffect(() => {
    const handler = () => {
      unlockAudio()
      requestNotificationPermission()
    }
    window.addEventListener('pointerdown', handler, { once: true })
    return () => window.removeEventListener('pointerdown', handler)
  }, [])

  function toggleTheme() {
    setTheme(prev => {
      const next: Theme = prev === 'dark' ? 'light' : 'dark'
      saveTheme(next)
      return next
    })
  }

  if (!unlocked) {
    return <PinGate theme={theme} onToggleTheme={toggleTheme} onUnlock={() => setUnlocked(true)} />
  }
  return <KitchenDisplay theme={theme} onToggleTheme={toggleTheme} />
}
