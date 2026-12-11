import { useEffect, useRef, useState } from 'react'
import { Alert, Button, Group, Select, Stack, Text, TextInput } from '../ui/index.ts'
import { useQueryClient } from '@tanstack/react-query'
import { refreshPantry, usePantryState } from '../lib/api/pantry.ts'
import { diffEdits } from '../domain/pantryEdits.ts'
import {
  clearPantryDraft,
  onHandChanges,
  type DroppedChange,
  type DroppedEdit,
} from '../lib/pantryDraft.ts'
import { useSavePantryDraft } from '../lib/pantryDraftActions.ts'
import { applyQuickAction, type QuickAction } from '../lib/pantryQuick.ts'
import { EmptyState } from '../components/EmptyState.tsx'
import { ErrorState } from '../components/ErrorState.tsx'
import { Loading } from '../components/Loading.tsx'
import UseSoon from './UseSoon.tsx'
import { AmountSheet } from './pantry/AmountSheet.tsx'
import { DiscardConfirm } from './pantry/DiscardConfirm.tsx'
import { OnHandRow } from './pantry/OnHandRow.tsx'
import { IngredientSection } from './pantry/IngredientSection.tsx'
import { ReadRow } from './pantry/ReadRow.tsx'
import { pantryRows, usePantryView } from './pantry/usePantryView.ts'
import { pantryLineKey, usePantryDraftLifecycle } from './pantry/usePantryDraftLifecycle.ts'
import { valid } from './pantry/lines.ts'
import type { Draft, Ingredient, Line } from './pantry/types.ts'
const DROPPED: Record<DroppedChange, string> = { amount: 'amount', expiry: 'expiry', removal: 'finished / threw away' }
export default function PantryPage() {
  const queryClient = useQueryClient()
  const {
    events, ingredients, household, today: day, isPending, error, isFetching, remaining, stockByIngredient: stock, version,
  } = usePantryState()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [rebased, setRebased] = useState<DroppedEdit[] | null>(null)
  const [focusKey, setFocusKey] = useState<string | null>(null)
  const newRow = useRef<HTMLDivElement>(null)
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [sheet, setSheet] = useState<{ key: string; action: 'used' | 'set' } | null>(null)
  const [askingDiscard, setAskingDiscard] = useState(false)
  const { base, view, dirty, byId, toTaste } = usePantryView({
    events, ingredients, day, remaining, stockByIngredient: stock, version, draft,
  })
  const closeEditor = () => {
    if (household) clearPantryDraft(household.id)
    setDraft(null)
    setEditing(false)
    setRebased(null)
    setOpenKey(null)
    setSheet(null)
    setAskingDiscard(false)
  }
  const edit = (fn: (d: Draft) => Draft) =>
    setDraft((d) => fn(d ?? { ...base!, origin: base!.lines, version, onHand: {} }))
  const patch = (key: string, p: Partial<Line>) => edit((d) => ({ ...d, lines: d.lines.map((l) => (l.key === key ? { ...l, ...p } : l)) }))
  const addLine = (i: Ingredient) => {
    const key = `new-${pantryLineKey.next++}`
    edit((d) => ({
      ...d,
      shown: d.shown.includes(i.id) ? d.shown : [...d.shown, i.id],
      lines: [...d.lines, { key, batchId: null, ingredientId: i.id, qty: i.pack_size ? Number(i.pack_size) : 1, expiry: null }],
    }))
    if (!i.name.toLowerCase().includes(search.trim().toLowerCase())) setSearch('')
    setFocusKey(key)
  }
  useEffect(() => {
    const el = newRow.current
    if (!el) return
    el.scrollIntoView({ block: 'center' })
    el.focus({ preventScroll: true })
  }, [focusKey])
  const act = (l: Line, action: QuickAction) => {
    if (action === 'used' || action === 'set') {
      setSheet({ key: l.key, action })
      return
    }
    patch(l.key, applyQuickAction(l, action))
    setOpenKey(null)
  }
  const remove = (l: Line, reason: 'finished' | 'discard') => {
    if (l.batchId === null) edit((d) => ({ ...d, lines: d.lines.filter((x) => x.key !== l.key) }))
    else patch(l.key, { removed: reason })
    setOpenKey(null)
  }
  const save = useSavePantryDraft({ onSuccess: closeEditor })
  usePantryDraftLifecycle({ household, base, version, draft, dirty, closeEditor, setDraft, setRebased, setEditing })
  const hasData = events !== undefined && household !== undefined && ingredients !== undefined
  const retry = () => { void refreshPantry(queryClient) }
  if (error && !hasData) return <ErrorState title="Couldn't load the pantry" onRetry={retry} retrying={isFetching} />
  if (isPending || !view || !day || !household || !ingredients) return <Loading label="Loading pantry" />
  const { catalogEmpty, addable, visible, droppedCount, originByKey } = pantryRows({ ingredients, view, byId, search, rebased })
  const sheetLine = sheet ? view.lines.find((l) => l.key === sheet.key) : undefined
  return (
    <Stack className="sp-pantry">
      <Group justify="space-between" className="sp-page-heading">
        <h1 className="sp-title">Pantry</h1>
        {!editing && !catalogEmpty && (
          <Button onClick={() => setEditing(true)}>Edit pantry</Button>
        )}
      </Group>
      {error && <ErrorState variant="inline" message="Can't refresh. Showing the saved pantry." onRetry={retry} retrying={isFetching} />}
      {rebased !== null && (
        <Alert color="yellow" variant="light" withCloseButton closeButtonLabel="Dismiss" onClose={() => setRebased(null)}>
          <Text size="sm">
            Updated with your partner's changes
            {droppedCount > 0 && ` · ${droppedCount} of your edits could not be applied — review`}
          </Text>
          {droppedCount > 0 && (
            <ul className="sp-inv-dropped">
              {rebased.map((edit) => (
                <li key={edit.batchId}>
                  {byId.get(edit.ingredientId)?.name ?? 'A removed batch'}: {edit.changes.map((change) => DROPPED[change]).join(', ')}
                </li>
              ))}
            </ul>
          )}
        </Alert>
      )}
      <UseSoon />
      {!catalogEmpty && <TextInput aria-label="Search pantry" placeholder="Search" value={search} onChange={(e) => setSearch(e.currentTarget.value)} />}
      <div className="sp-inv-body" data-editing={editing ? '' : undefined}>
        {editing && !catalogEmpty && (
          <div className="sp-inv-add">
            <Select
              label="Add item"
              placeholder="Search ingredients"
              searchable
              data={addable}
              value={null}
              nothingFoundMessage="No other ingredients"
              comboboxProps={{ position: 'bottom', middlewares: { flip: false, shift: false } }}
              onChange={(v) => {
                const i = v ? byId.get(v) : undefined
                if (i) addLine(i)
              }}
            />
          </div>
        )}
        {editing && (
          <Text size="sm" c="dimmed" className="sp-inv-help">
            Amounts already account for today's planned meals. Correct what's off; 0 means gone.
          </Text>
        )}
        {save.error && <Alert color="red">{save.error.message}</Alert>}
        {view.shown.length === 0 && !editing && (
          <div>
            {catalogEmpty ? (
              <EmptyState
                title="No ingredients yet"
                reason="Add ingredients first."
                action={{ label: 'Go to Ingredients', to: '/ingredients' }}
              />
            ) : (
              <EmptyState
                title="Nothing in the pantry"
                reason="Add what you have."
                action={{ label: 'Add items', onClick: () => setEditing(true) }}
              />
            )}
          </div>
        )}
        {view.shown.length === 0 && editing && (
          <div>
            <EmptyState
              title={catalogEmpty ? 'No ingredients yet' : 'Nothing in the pantry'}
              reason={catalogEmpty ? 'Add ingredients first.' : 'Add an item above.'}
              action={catalogEmpty ? { label: 'Go to Ingredients', to: '/ingredients' } : undefined}
            />
          </div>
        )}
        {view.shown.length > 0 && visible.length === 0 && (
          <div>
            <EmptyState
              title="No matches"
              reason={`Nothing matches “${search.trim()}”.`}
              action={{ label: 'Clear search', onClick: () => setSearch('') }}
            />
          </div>
        )}
        {visible.map((id) => {
          const ing = byId.get(id)!
          const mine = view.lines.filter((l) => l.ingredientId === id)
          if (!editing) {
            return (
              <ReadRow
                key={id}
                ingredient={ing}
                lines={mine}
                day={day}
                expiringDays={household.expiring_days}
                onOpen={() => setEditing(true)}
              />
            )
          }
          return (
            <IngredientSection
              key={id}
              ing={ing}
              mine={mine}
              day={day}
              expiringDays={household.expiring_days}
              focusKey={focusKey}
              openKey={openKey}
              originByKey={originByKey}
              newRow={newRow}
              onPatch={patch}
              onAdd={addLine}
              onAct={act}
              onRemove={remove}
              onToggle={setOpenKey}
            />
          )
        })}
      </div>
      {toTaste.length > 0 && (
        <Stack gap={0}>
          <h3 className="sp-lhead">To taste</h3>
          {toTaste.map((i) => (
            <OnHandRow
              key={i.id}
              ingredient={i}
              editing={editing}
              value={view.onHand[i.id] ?? i.on_hand}
              onChange={(onHand) =>
                edit((d) => {
                  const next = { ...d.onHand }
                  if (onHand === i.on_hand) delete next[i.id]
                  else next[i.id] = onHand
                  return { ...d, onHand: next }
                })
              }
            />
          ))}
        </Stack>
      )}
      {editing && (
        <div className="sp-savebar" role="region" aria-label="Edit pantry">
          <Button
            onClick={() => save.mutate({ edits: diffEdits(view.origin, view.lines), onHand: onHandChanges(view.onHand, ingredients) })}
            disabled={!dirty || !view.lines.every(valid)}
            loading={save.isPending}
          >
            Save changes
          </Button>
          <Button
            variant="default"
            onClick={() => {
              if (dirty) setAskingDiscard(true)
              else {
                closeEditor()
                save.reset()
              }
            }}
            disabled={save.isPending}
          >
            {dirty ? 'Discard' : 'Cancel'}
          </Button>
        </div>
      )}
      {sheet && sheetLine && (
        <AmountSheet
          ingredient={byId.get(sheetLine.ingredientId)!}
          line={sheetLine}
          action={sheet.action}
          onClose={() => setSheet(null)}
          onConfirm={(amount) => {
            patch(sheetLine.key, applyQuickAction(sheetLine, sheet.action, amount))
            setSheet(null)
            setOpenKey(null)
          }}
        />
      )}
      {askingDiscard && (
        <DiscardConfirm
          onKeep={() => setAskingDiscard(false)}
          onDiscard={() => {
            closeEditor()
            save.reset()
          }}
        />
      )}
    </Stack>
  )
}