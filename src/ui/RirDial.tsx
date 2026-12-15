import { useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { DIAL_RADIUS, dialAngle, dialCentre, dialChoice, isFast, isFlick } from './rirDial.ts'
import type { DialChoice, Motion } from './rirDial.ts'

interface DialRir {
  readonly rir: number
  readonly inTarget: boolean
}

interface Props {
  className: string
  label: string
  text: string
  value: number | null
  start: number
  dial: readonly DialRir[]
  clearText: string
  disabled: boolean
  onPick: (rir: number | null) => void
}

interface Pressed extends Motion {
  readonly pointerId: number
  readonly x: number
  readonly y: number
  readonly centre: { readonly x: number; readonly y: number }
  readonly choice: DialChoice | null
  readonly last: { readonly t: number; readonly x: number; readonly y: number }
}

const rirText = (rir: number, top: number) => (rir >= top ? `${top}+` : String(rir))

export function RirDialButton({ className, label, text, value, start, dial, clearText, disabled, onPick }: Props) {
  const held = useRef<Pressed | null>(null)
  const [pressed, setPressed] = useState<Pressed | null>(null)
  const rirs = dial.map((d) => d.rir)
  const top = rirs[rirs.length - 1]
  const shown: DialChoice = pressed?.choice ?? Math.min(value ?? start, top)
  const hold = (next: Pressed | null) => {
    const shownChanged = next?.choice !== held.current?.choice || (next === null) !== (held.current === null)
    held.current = next
    if (shownChanged) setPressed(next)
  }

  const press = (e: PointerEvent<HTMLButtonElement>) => {
    if (disabled || held.current) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const at = { t: e.timeStamp, x: e.clientX, y: e.clientY }
    hold({ pointerId: e.pointerId, x: at.x, y: at.y, centre: dialCentre(at.x, at.y, window.innerWidth, window.innerHeight), choice: null, last: at, pressedAt: at.t, fastAt: null })
  }
  const roll = (e: PointerEvent<HTMLButtonElement>) => {
    const now = held.current
    if (now?.pointerId !== e.pointerId) return
    const at = { t: e.timeStamp, x: e.clientX, y: e.clientY }
    const fast = isFast(Math.hypot(at.x - now.last.x, at.y - now.last.y), at.t - now.last.t)
    hold({ ...now, choice: dialChoice(at.x - now.x, at.y - now.y, rirs), last: at, fastAt: fast ? at.t : now.fastAt })
  }
  const release = (e: PointerEvent<HTMLButtonElement>) => {
    const now = held.current
    if (now?.pointerId !== e.pointerId) return
    hold(null)
    if (now.choice !== null && !isFlick(now, e.timeStamp)) onPick(now.choice === 'clear' ? null : now.choice)
  }
  const step = (e: KeyboardEvent<HTMLButtonElement>) => {
    const next = keyed(e.key, value ?? start, top)
    if (next === undefined) return
    e.preventDefault()
    onPick(next)
  }

  return (
    <>
      <button
        type="button"
        className={`rir-btn ${className}${value === null ? ' rir-none' : ''}`}
        aria-label={label}
        aria-keyshortcuts="ArrowUp ArrowDown Delete"
        disabled={disabled}
        onPointerDown={press}
        onPointerMove={roll}
        onPointerUp={release}
        onPointerCancel={() => hold(null)}
        onKeyDown={step}
      >
        {text}
      </button>
      {pressed &&
        createPortal(
          <div className="rir-dial" style={{ left: pressed.centre.x, top: pressed.centre.y }} aria-hidden="true">
            <span className="rir-dial-value">{shown === 'clear' ? clearText : rirText(shown, top)}</span>
            {dial.map(({ rir, inTarget }, i) => (
              <span key={rir} className={['rir-dial-item', inTarget && 'rir-target', shown === rir && 'chosen'].filter(Boolean).join(' ')} style={at(dialAngle(i, dial.length))}>
                {rirText(rir, top)}
              </span>
            ))}
            <span className={shown === 'clear' ? 'rir-dial-item rir-dial-clear chosen' : 'rir-dial-item rir-dial-clear'} style={at(dialAngle('clear', dial.length))}>
              {clearText}
            </span>
          </div>,
          document.body,
        )}
    </>
  )
}

function keyed(key: string, from: number, top: number): number | null | undefined {
  switch (key) {
    case 'ArrowUp':
    case 'ArrowRight':
      return Math.min(from + 1, top)
    case 'ArrowDown':
    case 'ArrowLeft':
      return Math.max(from - 1, 0)
    case 'Delete':
    case 'Backspace':
      return null
    default:
      return undefined
  }
}

function at(angle: number) {
  const rad = (angle * Math.PI) / 180
  return { transform: `translate(-50%, -50%) translate(${Math.sin(rad) * DIAL_RADIUS}px, ${-Math.cos(rad) * DIAL_RADIUS}px)` }
}
