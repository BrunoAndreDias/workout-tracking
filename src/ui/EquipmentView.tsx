import { useId, useState } from 'react'
import { activeGym, allEquipment, equipmentLabel, isChanged, isKnownEquipment, missingAt, needsOf } from '../modules/equipment/equipment.ts'
import type { EquipmentId } from '../modules/equipment/equipment.ts'
import { isNameTaken, newCustomEquipmentId } from '../modules/equipment/equipmentChange.ts'
import type { EquipmentAction } from '../modules/equipment/equipmentChange.ts'
import { CATALOG } from '../domain/catalogEntries.ts'
import type { CatalogEntry, Muscle } from '../domain/catalogEntries.ts'
import { catalogEntry, MUSCLE_LABEL } from '../domain/exerciseCatalog.ts'
import { MUSCLES } from '../domain/catalogEntries.ts'
import { isGymId, newId } from '../domain/ids.ts'
import { nameMatcher } from '../domain/names.ts'
import { DONE, fail } from '../domain/outcome.ts'
import type { Outcome } from '../domain/outcome.ts'
import type { Exercise } from '../domain/workouts.ts'
import { useEquipment } from './equipmentContext.ts'
import { materialText } from './format.ts'
import { MissingLine } from './MissingLine.tsx'
import { confirmRemoval, removeGymQuestion, removeOwnEquipmentQuestion } from './removals.ts'
import { CREATED_BY_YOU, NAME_TAKEN, NO_EQUIPMENT, nothingFound, YOURS } from './texts.ts'
import { InlineName } from './InlineName.tsx'
import { SearchField } from './SearchField.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { CopyList, PasteList } from './MaterialList.tsx'
import { CloseIcon, PlusIcon } from './icons.tsx'

function AddName({ label, button, onAdd }: { label: string; button: string; onAdd: (name: string) => Outcome<void> }) {
  const [name, setName] = useState('')
  const [refusal, setRefusal] = useState<string | null>(null)
  const readOnly = useReadOnly()
  const add = () => {
    if (!name.trim()) return
    const added = onAdd(name)
    setRefusal(added.ok ? null : added.error)
    if (added.ok) setName('')
  }
  return (
    <form
      className="equipment-add"
      onSubmit={(e) => {
        e.preventDefault()
        add()
      }}
    >
      <input
        className="field-input"
        aria-label={label}
        placeholder={label}
        disabled={readOnly}
        value={name}
        onChange={(e) => {
          setName(e.target.value)
          setRefusal(null)
        }}
      />
      <button type="submit" className="secondary" disabled={readOnly || !name.trim()}>
        {button}
      </button>
      {refusal !== null && (
        <p className="hint-text" role="status">
          {refusal}
        </p>
      )}
    </form>
  )
}

function useApply(): (action: EquipmentAction) => Outcome<void> {
  const { dispatch } = useEquipment()
  return (action) => {
    return isNameTaken(dispatch(action)) ? fail(NAME_TAKEN) : DONE
  }
}

function Gyms() {
  const titleId = useId()
  const { state, dispatch } = useEquipment()
  const readOnly = useReadOnly()
  const apply = useApply()
  const gym = activeGym(state)
  return (
    <section className="card equipment-card" aria-labelledby={titleId}>
      <h2 id={titleId} className="blocks-title">
        Locais
      </h2>
      <p className="muted hint">Marca o material de cada sítio onde treinas. Ao escolher um exercício, o que dá para fazer no local ativo aparece primeiro.</p>
      {state.gyms.length > 0 && (
        <div className="filter-chips" role="group" aria-label="Local ativo">
          {state.gyms.map((g) => (
            <button key={g.id} type="button" className="filter-chip" aria-pressed={g.id === gym?.id} onClick={() => dispatch({ type: 'setActiveGym', gymId: g.id })}>
              {g.name}
            </button>
          ))}
        </div>
      )}
      <AddName label="Nome do novo local" button="Adicionar local" onAdd={(name) => apply({ type: 'addGym', gymId: newId(isGymId), name })} />
      {!gym && <PasteList disabled={readOnly} />}
      {gym && (
        <fieldset className="equipment-has" disabled={readOnly}>
          <legend className="equipment-has-head">
            <InlineName name={gym.name} label="Nome do local" onRename={(name) => apply({ type: 'renameGym', gymId: gym.id, name })} />
          </legend>
          <div className="equipment-has-actions">
            <span className="muted hint">
              {gym.has.length} de {allEquipment(state).length}
            </span>
            <button type="button" className="link-btn" onClick={() => dispatch({ type: 'setAllHas', gymId: gym.id })}>
              Marcar tudo
            </button>
            <button type="button" className="link-btn" onClick={() => dispatch({ type: 'clearHas', gymId: gym.id })}>
              Limpar
            </button>
            <CopyList />
            <PasteList disabled={false} />
            <button
              type="button"
              className="link-btn danger"
              onClick={() => confirmRemoval(removeGymQuestion(gym.name)) && dispatch({ type: 'removeGym', gymId: gym.id })}
            >
              Remover local
            </button>
          </div>
          <ul className="equipment-checks" aria-label={`Material em ${gym.name}`}>
            {allEquipment(state).map((e) => (
              <li key={e.id}>
                <label className="equipment-check">
                  <input type="checkbox" checked={gym.has.includes(e.id)} onChange={() => dispatch({ type: 'toggleHas', gymId: gym.id, equipmentId: e.id })} />
                  {e.label}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
    </section>
  )
}

function OwnEquipment() {
  const titleId = useId()
  const { state, dispatch } = useEquipment()
  const readOnly = useReadOnly()
  const apply = useApply()
  return (
    <section className="card equipment-card" aria-labelledby={titleId}>
      <h2 id={titleId} className="blocks-title">
        O teu material
      </h2>
      <p className="muted hint">Material que não está na lista, como elásticos ou um TRX.</p>
      {state.custom.length > 0 && (
        <ul className="own-list">
          {state.custom.map((c) => (
            <li key={c.id} className="own-row">
              <span className="own-main">
                <InlineName name={c.name} label="Nome do material" onRename={(name) => apply({ type: 'renameCustom', id: c.id, name })} />
              </span>
              <button
                type="button"
                className="link-btn danger"
                aria-label={`Remover ${c.name}`}
                disabled={readOnly}
                onClick={() => confirmRemoval(removeOwnEquipmentQuestion(c.name)) && dispatch({ type: 'removeCustom', id: c.id })}
              >
                Remover
              </button>
            </li>
          ))}
        </ul>
      )}
      <AddName label="Novo material" button="Adicionar material" onAdd={(name) => apply({ type: 'addCustom', id: newCustomEquipmentId(), name })} />
    </section>
  )
}

function ExerciseNeeds({ name, sub }: { name: string; sub: string }) {
  const { state, dispatch } = useEquipment()
  const readOnly = useReadOnly()
  const needs = needsOf(state, name)
  const missing = missingAt(state, name)
  const set = (next: readonly EquipmentId[]) => dispatch({ type: 'setNeeds', name, needs: next })
  const addable = allEquipment(state).filter((e) => !needs.includes(e.id))
  return (
    <li className={missing.length > 0 ? 'equipment-exercise is-missing' : 'equipment-exercise'}>
      <div className="equipment-exercise-head">
        <span className="result-main">
          <span className="result-name">{name}</span>
          <span className="result-sub">{sub}</span>
        </span>
        {isChanged(state, name) && (
          <>
            <span className="changed-tag">Alterado</span>
            <button type="button" className="link-btn" aria-label={`Repor o material de ${name}`} disabled={readOnly} onClick={() => dispatch({ type: 'resetNeeds', name })}>
              Repor
            </button>
          </>
        )}
      </div>
      <ul className="equipment-needs" aria-label={`Material de ${name}`}>
        {needs.length === 0 && <li className="muted hint">{NO_EQUIPMENT}</li>}
        {needs.map((id) => (
          <li key={id}>
            <button
              type="button"
              className={missing.includes(id) ? 'need-chip lacking' : 'need-chip'}
              aria-label={`Tirar ${equipmentLabel(state, id)} de ${name}`}
              disabled={readOnly}
              onClick={() => set(needs.filter((n) => n !== id))}
            >
              {equipmentLabel(state, id)}
              <CloseIcon size={10} />
            </button>
          </li>
        ))}
        <li className="need-add-item">
          <PlusIcon size={12} />
          <select
            className="need-add"
            aria-label={`Juntar material a ${name}`}
            disabled={readOnly}
            value=""
            onChange={(e) => {
              const id = e.target.value
              if (isKnownEquipment(state.custom, id)) set([...needs, id])
            }}
          >
            <option value="">Material</option>
            {addable.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </select>
        </li>
      </ul>
      {missing.length > 0 && <MissingLine as="p" material={materialText(state, missing)} />}
    </li>
  )
}

type Shelf = Muscle | 'changed' | 'own'

function ExerciseList({ exercises }: { exercises: readonly Exercise[] }) {
  const titleId = useId()
  const { state } = useEquipment()
  const [query, setQuery] = useState('')
  const [shelf, setShelf] = useState<Shelf>('chest')
  const searching = query.trim() !== ''
  const matches = nameMatcher(query)
  const onShelf = (name: string, entry: CatalogEntry | undefined) => (shelf === 'changed' ? isChanged(state, name) : shelf === 'own' ? !entry : entry?.muscle === shelf)
  const shown = (name: string, entry: CatalogEntry | undefined) => (searching ? matches(name) : onShelf(name, entry))
  const own = exercises.filter((e) => !catalogEntry(e.name) && shown(e.name, undefined))
  const catalog = CATALOG.filter((e) => shown(e.name, e))
  const chip = (id: Shelf, label: string) => (
    <button key={id} type="button" className="filter-chip" aria-pressed={!searching && shelf === id} onClick={() => (setShelf(id), setQuery(''))}>
      {label}
    </button>
  )
  return (
    <section className="card equipment-card" aria-labelledby={titleId}>
      <h2 id={titleId} className="blocks-title">
        Exercícios
      </h2>
      <p className="muted hint">Cada exercício vem com o material que costuma pedir. Se não bate certo com o que fazes, tira ou junta material.</p>
      <SearchField value={query} onChange={setQuery} autoFocus={false} onEnter={null} />
      <div className="filter-chips" role="group" aria-label="Mostrar">
        {chip('changed', 'Alterados')}
        {exercises.some((e) => !catalogEntry(e.name)) && chip('own', YOURS)}
        {MUSCLES.map((m) => chip(m, MUSCLE_LABEL[m]))}
      </div>
      <ul className="equipment-exercises">
        {own.map((e) => (
          <ExerciseNeeds key={e.id} name={e.name} sub={CREATED_BY_YOU} />
        ))}
        {catalog.map((e) => (
          <ExerciseNeeds key={e.id} name={e.name} sub={MUSCLE_LABEL[e.muscle]} />
        ))}
      </ul>
      {own.length + catalog.length === 0 && (
        <p className="results-hint">{searching ? nothingFound(query.trim()) : shelf === 'changed' ? 'Ainda não corrigiste o material de nenhum exercício.' : 'Nenhum exercício aqui.'}</p>
      )}
    </section>
  )
}

export function EquipmentView({ exercises }: { exercises: readonly Exercise[] }) {
  return (
    <>
      <Gyms />
      <OwnEquipment />
      <ExerciseList exercises={exercises} />
    </>
  )
}
