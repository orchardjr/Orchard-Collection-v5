import { useState, type FormEvent, type InputHTMLAttributes } from 'react'
import { Button } from '../../components/ui/Button'
import { DialogShell } from '../../components/ui/DialogShell'
import type { CreateInput } from '../../db/repositories/BaseRepository'
import {
  isopodEventKinds,
  isopodStatuses,
  type IsopodColony,
  type IsopodEvent,
  type IsopodEventKind,
  type IsopodStatus,
} from '../../models/Isopod'
import { localDateTime } from './isopodLogic'

export const isopodInput =
  'min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-accent focus:ring-2 focus:ring-accent/20'
const labelClass = 'block space-y-1.5 text-sm font-medium text-foreground'
const text = (data: FormData, key: string) => String(data.get(key) ?? '').trim()
const optionalNumber = (data: FormData, key: string) =>
  text(data, key) === '' ? undefined : Number(text(data, key))

function Field({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={labelClass}>
      <span>{label}</span>
      <input className={isopodInput} {...props} />
    </label>
  )
}

function FormFooter({
  pending,
  error,
  cancel,
  label,
}: {
  pending: boolean
  error: string
  cancel: () => void
  label: string
}) {
  return (
    <>
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-100 p-3 text-sm text-red-800"
        >
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button variant="secondary" disabled={pending} onClick={cancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : label}
        </Button>
      </div>
    </>
  )
}

export function ColonyForm({
  colony,
  close,
  save,
}: {
  colony?: IsopodColony
  close: () => void
  save: (value: CreateInput<IsopodColony>) => Promise<void>
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const data = new FormData(event.currentTarget)
    const name = text(data, 'name')
    const species = text(data, 'species')
    if (!name || !species) {
      setError('Enter a colony name and species.')
      return
    }
    setPending(true)
    setError('')
    try {
      await save({
        name,
        species,
        morph: text(data, 'morph'),
        status: text(data, 'status') as IsopodStatus,
        source: text(data, 'source'),
        acquiredOn: text(data, 'acquiredOn') || undefined,
        enclosure: text(data, 'enclosure'),
        substrate: text(data, 'substrate'),
        startingCount: optionalNumber(data, 'startingCount'),
        targetTemp: optionalNumber(data, 'targetTemp'),
        targetHumidity: optionalNumber(data, 'targetHumidity'),
        notes: text(data, 'notes'),
      })
      close()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save colony.')
    } finally {
      setPending(false)
    }
  }

  return (
    <DialogShell
      title={colony ? 'Edit colony' : 'Add isopod colony'}
      description="Identification, setup and husbandry details."
      onClose={() => {
        if (!pending) close()
      }}
    >
      <form
        onSubmit={(event) => void submit(event)}
        className="space-y-5 p-5 sm:p-6"
      >
        <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Colony name"
            name="name"
            required
            defaultValue={colony?.name}
            placeholder="e.g. Assorted Laevis"
          />
          <Field
            label="Species (scientific name)"
            name="species"
            required
            defaultValue={colony?.species}
            placeholder="e.g. Porcellio laevis"
          />
          <Field
            label="Morph / variety"
            name="morph"
            defaultValue={colony?.morph}
            placeholder="e.g. Dairy Cow"
          />
          <label className={labelClass}>
            <span>Status</span>
            <select
              name="status"
              className={isopodInput}
              defaultValue={colony?.status ?? 'Active'}
            >
              {isopodStatuses.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </label>
          <Field
            label="Acquisition date"
            name="acquiredOn"
            type="date"
            defaultValue={colony?.acquiredOn}
          />
          <Field
            label="Source / breeder"
            name="source"
            defaultValue={colony?.source}
          />
          <Field
            label="Enclosure / bin"
            name="enclosure"
            defaultValue={colony?.enclosure}
          />
          <Field
            label="Substrate"
            name="substrate"
            defaultValue={colony?.substrate}
          />
          <Field
            label="Starting population (estimated)"
            name="startingCount"
            type="number"
            min={0}
            max={2147483647}
            step={1}
            defaultValue={colony?.startingCount}
          />
          <Field
            label="Target temperature (°C)"
            name="targetTemp"
            type="number"
            step="0.1"
            defaultValue={colony?.targetTemp}
          />
          <Field
            label="Target humidity (%)"
            name="targetHumidity"
            type="number"
            min={0}
            max={100}
            step="0.1"
            defaultValue={colony?.targetHumidity}
          />
          <label className={labelClass + ' sm:col-span-2'}>
            <span>Care notes</span>
            <textarea
              className={isopodInput}
              name="notes"
              rows={3}
              defaultValue={colony?.notes}
              placeholder="Moisture gradient, leaf litter, calcium source, ventilation…"
            />
          </label>
        </fieldset>
        <FormFooter
          pending={pending}
          error={error}
          cancel={close}
          label="Save colony"
        />
      </form>
    </DialogShell>
  )
}

export function IsopodEventForm({
  event,
  kind: initialKind,
  colonyId,
  close,
  save,
}: {
  event?: IsopodEvent
  kind?: IsopodEventKind
  colonyId: string
  close: () => void
  save: (value: CreateInput<IsopodEvent>) => Promise<void>
}) {
  const [kind, setKind] = useState<IsopodEventKind>(
    event?.kind ?? initialKind ?? 'Feeding',
  )
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (pending) return
    const data = new FormData(e.currentTarget)
    const occurredAt = new Date(text(data, 'occurredAt'))
    const count =
      kind === 'Population count' ? optionalNumber(data, 'count') : undefined
    const temperature = optionalNumber(data, 'temperature')
    const humidity = optionalNumber(data, 'humidity')
    const notes = text(data, 'notes')
    if (
      !Number.isFinite(occurredAt.getTime()) ||
      (kind === 'Population count' && count === undefined) ||
      (!notes &&
        count === undefined &&
        temperature === undefined &&
        humidity === undefined)
    ) {
      setError(
        'Enter a valid date and at least one observation or measurement.',
      )
      return
    }
    setPending(true)
    setError('')
    try {
      await save({
        colonyId,
        kind,
        occurredAt,
        count,
        temperature,
        humidity,
        notes,
      })
      close()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not save care entry.',
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <DialogShell
      title={event ? 'Edit care entry' : 'Log colony care'}
      description="Record maintenance, measurements or observations."
      onClose={() => {
        if (!pending) close()
      }}
    >
      <form onSubmit={(e) => void submit(e)} className="space-y-5 p-5 sm:p-6">
        <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            <span>Activity</span>
            <select
              className={isopodInput}
              value={kind}
              onChange={(e) => setKind(e.target.value as IsopodEventKind)}
            >
              {isopodEventKinds.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <Field
            label="Date and time"
            name="occurredAt"
            type="datetime-local"
            required
            defaultValue={localDateTime(event?.occurredAt)}
          />
          {kind === 'Population count' && (
            <Field
              label="Estimated population"
              name="count"
              type="number"
              min={0}
              max={2147483647}
              step={1}
              required
              defaultValue={event?.count}
            />
          )}
          <Field
            label="Measured temperature (°C)"
            name="temperature"
            type="number"
            step="0.1"
            defaultValue={event?.temperature}
          />
          <Field
            label="Measured humidity (%)"
            name="humidity"
            type="number"
            min={0}
            max={100}
            step="0.1"
            defaultValue={event?.humidity}
          />
          <label className={labelClass + ' sm:col-span-2'}>
            <span>Details / notes</span>
            <textarea
              name="notes"
              className={isopodInput}
              rows={4}
              defaultValue={event?.notes}
              placeholder={
                kind === 'Feeding'
                  ? 'Food offered, amount and consumption…'
                  : kind === 'Moisture check'
                    ? 'Water added, damp and dry sides, substrate moisture…'
                    : kind === 'Breeding'
                      ? 'Mancae sightings, breeding activity…'
                      : 'Record what you observed or changed…'
              }
            />
          </label>
        </fieldset>
        <FormFooter
          pending={pending}
          error={error}
          cancel={close}
          label="Save entry"
        />
      </form>
    </DialogShell>
  )
}
