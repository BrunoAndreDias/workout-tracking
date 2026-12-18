import { useEffect, useId, useRef, useState } from 'react'
import { MUSCLE_GROUP_LABEL, REGIONS } from '../domain/anatomy.ts'
import type { MuscleGroup, Side } from '../domain/anatomy.ts'
import { blockMuscles } from '../domain/muscles.ts'
import type { MuscleVolume } from '../domain/muscles.ts'
import { decimalText, ratioText } from '../domain/numbers.ts'
import { rankedVolumes, REFERENCE_RANGE, volumeNotes, volumeZone } from '../domain/volume.ts'
import type { VolumeNote, VolumeZone } from '../domain/volume.ts'
import { knownNames } from '../domain/workouts.ts'
import type { WorkoutDay, WorkoutState } from '../domain/workouts.ts'
import { HALVES, regionsOf } from './bodyHalves.ts'
import { FIGURE_BOX, MIRROR, SIDE_LABEL } from './bodyShape.ts'
import { MUSCLES_TITLE, NO_SETS, setCount } from './texts.ts'

declare module 'react' {
  interface CSSProperties {
    [property: `--${string}`]: string
  }
}

const ZONE_LABEL: Record<VolumeZone, string> = { below: 'abaixo', within: 'na zona', above: 'acima' }
const percent = (n: number, of: number) => `${Math.round((n / of) * 100)}%`
const VOLUME_FLOOR = 22

interface Selection {
  selected: MuscleGroup | null
  onSelect: (muscle: MuscleGroup | null) => void
}

function VolumeFigure({ side, sets: setsOf, most, selected, onSelect }: Selection & { side: Side; sets: ReadonlyMap<MuscleGroup, number>; most: number }) {
  const regions = regionsOf(side)
  const half = (transform: string | null) => (
    <g transform={transform ?? undefined}>
      <path className="bm-base" d={HALVES[side].outline} />
      {regions.map(([region, d]) => {
        const group = REGIONS[region].group
        if (!group) return <path key={region} className="bm-region volume-uncounted" d={d} />
        const n = setsOf.get(group) ?? 0
        const style = n > 0 ? { '--volume': `${Math.round(VOLUME_FLOOR + (n / most) * (100 - VOLUME_FLOOR))}%` } : undefined
        return (
          <path
            key={region}
            className="bm-region volume-region"
            d={d}
            style={style}
            data-group={group}
            data-untrained={n === 0 || undefined}
            data-selected={group === selected || undefined}
            onClick={() => onSelect(group === selected ? null : group)}
          >
            <title>{`${REGIONS[region].label}: ${n === 0 ? NO_SETS : setCount(n)}`}</title>
          </path>
        )
      })}
    </g>
  )
  return (
    <figure className="volume-figure">
      <svg className="bm" viewBox={FIGURE_BOX} aria-hidden="true" focusable="false" data-picked={selected !== null || undefined}>
        {half(null)}
        {half(MIRROR)}
      </svg>
      <figcaption>{SIDE_LABEL[side]}</figcaption>
    </figure>
  )
}

function VolumeRow({ volume, top, total, scale, selected, onSelect }: Selection & { volume: MuscleVolume; top: boolean; total: number; scale: number }) {
  const ref = useRef<HTMLButtonElement>(null)
  const picked = selected === volume.muscle
  useEffect(() => {
    if (picked) ref.current?.scrollIntoView({ block: 'nearest' })
  }, [picked])
  const zone = volumeZone(volume.sets)
  const at = (n: number) => `${(n / scale) * 100}%`
  return (
    <li>
      <button
        ref={ref}
        type="button"
        className="volume-row"
        aria-pressed={picked}
        data-top={top || undefined}
        data-dim={(selected !== null && !picked) || undefined}
        onClick={() => onSelect(picked ? null : volume.muscle)}
      >
        <span className="muscle-name">{MUSCLE_GROUP_LABEL[volume.muscle]}</span>
        <span className="volume-track" aria-hidden="true" style={{ '--low': at(REFERENCE_RANGE.low), '--high': at(REFERENCE_RANGE.high) }}>
          <span className="volume-bar" style={{ width: at(volume.sets) }} />
        </span>
        <span className="volume-sets">{volume.sets === 0 ? NO_SETS : setCount(volume.sets)}</span>
        {zone ? <span className={`volume-zone zone-${zone}`}>{ZONE_LABEL[zone]}</span> : <span />}
        {picked && (
          <span className="volume-detail">
            {volume.sets === 0 ? 'Nenhum exercício do plano trabalha este grupo.' : `${percent(volume.sets, total)} das séries da semana · ${volume.days.join(' · ')}`}
          </span>
        )}
      </button>
    </li>
  )
}

const list = (ms: readonly MuscleVolume[], withSets: boolean) => ms.map((m) => (withSets ? `${MUSCLE_GROUP_LABEL[m.muscle]} (${decimalText(m.sets)})` : MUSCLE_GROUP_LABEL[m.muscle])).join(', ')

function noteText(note: VolumeNote): string {
  const { low, high } = REFERENCE_RANGE
  switch (note.kind) {
    case 'untrained':
      return `Sem séries no plano: ${list(note.muscles, false)}.`
    case 'below':
      return `Abaixo de ${low} séries por semana: ${list(note.muscles, true)}.`
    case 'above':
      return `Acima de ${high} séries por semana: ${list(note.muscles, true)}.`
    case 'uneven':
      return `${MUSCLE_GROUP_LABEL[note.more.muscle]} tem ${ratioText(note.ratio)}× as séries de ${MUSCLE_GROUP_LABEL[note.less.muscle]}.`
  }
}

export function BlockMuscles({ days, exercises, titled }: { days: readonly WorkoutDay[]; exercises: WorkoutState['exercises']; titled: boolean }) {
  const titleId = useId()
  const [selected, setSelected] = useState<MuscleGroup | null>(null)
  const { muscles, ungrouped } = blockMuscles(days, knownNames(exercises))
  const ranked = rankedVolumes(muscles)
  const untrained = muscles.filter((m) => m.sets === 0)
  const most = ranked[0]?.sets ?? 0
  const total = ranked.reduce((n, m) => n + m.sets, 0)
  const scale = Math.max(most, REFERENCE_RANGE.high + 4)
  const setsOf = new Map(muscles.map((m) => [m.muscle, m.sets]))
  const notes = volumeNotes(muscles)
  const pick = { selected, onSelect: setSelected }
  const row = (m: MuscleVolume) => <VolumeRow key={m.muscle} volume={m} top={m.sets > 0 && m.sets === most} total={total} scale={scale} {...pick} />
  return (
    <section
      className={titled ? 'card block-muscles' : 'block-muscles block-muscles-in-panel'}
      aria-labelledby={titled ? titleId : undefined}
      aria-label={titled ? undefined : MUSCLES_TITLE}
      onClick={(e) => e.target === e.currentTarget && setSelected(null)}
    >
      {titled && (
        <h3 id={titleId} className="blocks-title">
          {MUSCLES_TITLE}
        </h3>
      )}
      <div className="volume-layout">
        <div className="volume-body">
          <div className="volume-figures">
            <VolumeFigure side="front" sets={setsOf} most={most || 1} {...pick} />
            <VolumeFigure side="back" sets={setsOf} most={most || 1} {...pick} />
          </div>
          <p className="volume-legend muted">
            Menos <span className="volume-scale" aria-hidden="true" style={{ '--volume-floor': `${VOLUME_FLOOR}%` }} /> Mais <span className="volume-untrained-key" aria-hidden="true" /> Sem séries
          </p>
          <p className="muted volume-hint">Toca num músculo para o ver na lista.</p>
        </div>
        <div className="volume-lists">
          <ol className="volume-rows" aria-label="Grupos musculares, do que tem mais séries ao que tem menos">
            {ranked.map(row)}
          </ol>
          {untrained.length > 0 && (
            <ul className="volume-rows volume-gaps" aria-label="Grupos sem séries">
              {untrained.map(row)}
            </ul>
          )}
          <p className="muted muscles-note">
            A faixa tracejada marca {REFERENCE_RANGE.low}–{REFERENCE_RANGE.high} séries.
          </p>
        </div>
      </div>
      {ungrouped.length > 0 && <p className="muted muscles-note">Sem grupo muscular: {ungrouped.map((u) => `${u.name} (${setCount(u.sets)})`).join(' · ')}</p>}
      <div className="volume-notes">
        <h4 className="day-muscles-title">Onde podes olhar</h4>
        {notes.length > 0 ? (
          <ul>
            {notes.map((n) => (
              <li key={n.kind === 'uneven' ? `${n.more.muscle}-${n.less.muscle}` : n.kind}>{noteText(n)}</li>
            ))}
          </ul>
        ) : (
          <p className="muted">Nada a assinalar.</p>
        )}
        <p className="muted">
          Para referência: {REFERENCE_RANGE.low}–{REFERENCE_RANGE.high} séries por semana é um intervalo comum para crescer. Não é uma regra.
        </p>
      </div>
      <p className="muted muscles-note">Séries planeadas por semana, contando cada dia uma vez.</p>
    </section>
  )
}
