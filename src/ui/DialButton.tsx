import { useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { dialAngle, dialCentre, dialChoice, dialRadius, dialReach, isFast, isFlick } from './dial.ts'
import type { DialChoice, Motion } from './dial.ts'

export interface DialItem {
  readonly value: number
  readonly text: string
  readonly tone: 'target' | 'alarm' | null
}

interface Props {
  className: string
  label: string
  text: string
  value: number | null
  start: number
  items: readonly DialItem[]
  clearText: string
  disabled: boolean
  onPick: (value: number | null) => void
}

interface Pressed extends Motion {
  readonly pointerId: number
  readonly x: number
  readonly y: number
  readonly centre: { readonly x: number; readonly y: number }
  readonly choice: DialChoice | null
  readonly last: { readonly t: number; readonly x: number; readonly y: number }
}

export function DialButton({ className, label, text, value, start, items, clearText, disabled, onPick }: Props) {
  const held = useRef<Pressed | null>(null)
  const [pressed, setPressed] = useState<Pressed | null>(null)
  const values = items.map((d) => d.value)
  const top = values[values.length - 1]
  const radius = dialRadius(items.length)
  const shown: DialChoice | null = pressed?.choice ?? (value === null ? null : Math.min(value, top))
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
    hold({ pointerId: e.pointerId, x: at.x, y: at.y, centre: dialCentre(at.x, at.y, window.innerWidth, window.innerHeight, radius), choice: null, last: at, pressedAt: at.t, fastAt: null })
  }
  const roll = (e: PointerEvent<HTMLButtonElement>) => {
    const now = held.current
    if (now?.pointerId !== e.pointerId) return
    const at = { t: e.timeStamp, x: e.clientX, y: e.clientY }
    const fast = isFast(Math.hypot(at.x - now.last.x, at.y - now.last.y), at.t - now.last.t)
    hold({ ...now, choice: dialChoice(at.x - now.x, at.y - now.y, values), last: at, fastAt: fast ? at.t : now.fastAt })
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
        className={`dial-btn ${className}${value === null ? ' dial-none' : ''}`}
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
          <div className="dial" style={{ left: pressed.centre.x, top: pressed.centre.y }} aria-hidden="true">
            <span className="dial-face" style={face(dialReach(radius))} />
            <span className="dial-value">{shown === 'clear' ? clearText : items.find((d) => d.value === shown)?.text}</span>
            {items.map(({ value: item, text: itemText, tone }, i) => (
              <span key={item} className={['dial-item', tone && `dial-${tone}`, shown === item && 'chosen'].filter(Boolean).join(' ')} style={at(dialAngle(i, items.length), radius)}>
                {itemText}
              </span>
            ))}
            <span className={shown === 'clear' ? 'dial-item dial-clear chosen' : 'dial-item dial-clear'} style={at(dialAngle('clear', items.length), radius)}>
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

const face = (reach: number) => ({ left: -reach, top: -reach, width: 2 * reach, height: 2 * reach })

function at(angle: number, radius: number) {
  const rad = (angle * Math.PI) / 180
  return { transform: `translate(-50%, -50%) translate(${Math.sin(rad) * radius}px, ${-Math.cos(rad) * radius}px)` }
}
