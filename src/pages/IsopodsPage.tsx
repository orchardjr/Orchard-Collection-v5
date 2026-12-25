import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Droplets,
  History,
  Pencil,
  Plus,
  Search,
  Shell,
  Thermometer,
  Trash2,
  Users,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { Page } from '../components/ui/Page'
import { PropertyField } from '../components/ui/PropertyField'
import { StatCard } from '../components/ui/StatCard'
import { isopodColonies, isopodEvents } from '../data/isopodRepositories'
import {
  ColonyForm,
  IsopodEventForm,
  isopodInput,
} from '../features/isopods/IsopodForms'
import {
  colonyHistory,
  filterColonies,
  latestPopulation,
} from '../features/isopods/isopodLogic'
import {
  isopodEventKinds,
  type IsopodColony,
  type IsopodEvent,
  type IsopodEventKind,
} from '../models/Isopod'

const statusVariant = {
  Active: 'success',
  Monitoring: 'warning',
  Archived: 'neutral',
} as const
const dateLabel = (date?: Date) =>
  date
    ? date.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Not recorded'
const measurement = (value: number | undefined, unit: string) =>
  value == null ? undefined : value + unit

function ColonyCard({
  colony,
  events,
}: {
  colony: IsopodColony
  events: IsopodEvent[]
}) {
  const history = colonyHistory(events, colony.id)
  const population = latestPopulation(colony, events)
  return (
    <Link
      to={'/isopods/' + colony.id}
      className="group block min-w-0 rounded-[1.4rem] focus-visible:outline-2 focus-visible:outline-accent"
    >
      <Card hover className="h-full space-y-5">
        <div className="flex items-start gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
            <Shell size={24} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="break-words font-display text-xl font-semibold leading-tight">
              {colony.name}
            </h2>
            <p className="mt-1 break-words text-sm italic text-muted-foreground">
              {colony.species}
            </p>
            {colony.morph && (
              <p className="mt-1 break-words text-sm text-muted-foreground">
                {colony.morph}
              </p>
            )}
          </div>
          <Badge variant={statusVariant[colony.status]}>{colony.status}</Badge>
        </div>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-4 rounded-2xl bg-surface-muted p-4 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">
              Estimated population
            </dt>
            <dd className="mt-1 font-semibold">
              {population.count ?? 'Unknown'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Enclosure</dt>
            <dd className="mt-1 break-words font-semibold">
              {colony.enclosure || 'Not recorded'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">
              Target temperature
            </dt>
            <dd className="mt-1 font-semibold">
              {measurement(colony.targetTemp, ' °C') ?? '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Target humidity</dt>
            <dd className="mt-1 font-semibold">
              {measurement(colony.targetHumidity, '%') ?? '—'}
            </dd>
          </div>
        </dl>
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>Last care: {dateLabel(history[0]?.occurredAt)}</span>
          <span className="flex items-center gap-1 font-semibold text-accent">
            View colony <ArrowRight size={15} />
          </span>
        </div>
      </Card>
    </Link>
  )
}

export function IsopodsPage() {
  const { colonyId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const client = useQueryClient()
  const queryKey = ['isopods', user?.id ?? 'local']
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const [colonies, events] = await Promise.all([
        isopodColonies.getAll(),
        isopodEvents.getAll(),
      ])
      return { colonies, events }
    },
    throwOnError: false,
  })
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('Current')
  const [kindFilter, setKindFilter] = useState('All')
  const [profile, setProfile] = useState<IsopodColony | 'new'>()
  const [entry, setEntry] = useState<{
    kind?: IsopodEventKind
    event?: IsopodEvent
  }>()
  const [deleteError, setDeleteError] = useState('')
  const [deletingId, setDeletingId] = useState<string>()
  const refresh = () => client.invalidateQueries({ queryKey })

  if (query.isPending)
    return (
      <Page title="Isopods">
        <p role="status">Loading isopod colonies…</p>
      </Page>
    )
  if (!query.data || query.isError)
    return (
      <Page title="Isopods">
        <Card title="Could not load isopod records">
          <p role="alert" className="text-sm text-muted-foreground">
            {query.error?.message ?? 'Try again.'}
          </p>
          <Button className="mt-4" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </Card>
      </Page>
    )

  const { colonies, events } = query.data
  const colony = colonies.find((item) => item.id === colonyId)
  const current = colonies.filter((item) => item.status !== 'Archived')
  const visible = filterColonies(colonies, search, status)

  async function deleteEntry(event: IsopodEvent) {
    if (!window.confirm('Delete this care entry permanently?')) return
    setDeletingId(event.id)
    setDeleteError('')
    try {
      await isopodEvents.delete(event.id)
      await refresh()
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : 'Could not delete entry.',
      )
    } finally {
      setDeletingId(undefined)
    }
  }

  const profileDialog = profile && (
    <ColonyForm
      key={profile === 'new' ? 'new' : profile.id}
      colony={profile === 'new' ? undefined : profile}
      close={() => setProfile(undefined)}
      save={async (input) => {
        const saved =
          profile === 'new'
            ? await isopodColonies.create(input)
            : await isopodColonies.update(profile.id, input)
        if (!saved) throw new Error('This colony no longer exists.')
        await refresh()
        if (profile === 'new') navigate('/isopods/' + saved.id)
      }}
    />
  )

  if (!colonyId)
    return (
      <Page
        title="Isopods"
        subtitle="Manage your colonies, enclosure conditions and ongoing care."
        actions={
          <Button onClick={() => setProfile('new')}>
            <Plus size={17} /> Add colony
          </Button>
        }
      >
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Current colonies"
              value={current.length}
              icon={Shell}
            />
            <StatCard
              label="Species"
              value={
                new Set(
                  current.map((item) => item.species.trim().toLowerCase()),
                ).size
              }
              icon={Users}
            />
            <StatCard
              label="Monitoring"
              value={
                current.filter((item) => item.status === 'Monitoring').length
              }
              icon={Droplets}
            />
            <StatCard
              label="Care entries"
              value={events.length}
              icon={History}
            />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative flex-1">
              <Search
                size={17}
                className="pointer-events-none absolute left-3.5 top-3.5 text-muted-foreground"
              />
              <input
                className={isopodInput + ' pl-10'}
                type="search"
                aria-label="Search colonies"
                placeholder="Search species, morph or enclosure…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <select
              className={isopodInput + ' sm:w-44'}
              aria-label="Colony status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {['Current', 'Active', 'Monitoring', 'Archived', 'All'].map(
                (item) => (
                  <option key={item}>{item}</option>
                ),
              )}
            </select>
          </div>
          {visible.length ? (
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {visible.map((item) => (
                <ColonyCard key={item.id} colony={item} events={events} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Shell}
              title={
                colonies.length
                  ? 'No matching colonies'
                  : 'Start your isopod collection'
              }
              description={
                colonies.length
                  ? 'Try a different search or status filter.'
                  : 'Add your first colony to record its species, morph, enclosure and care history.'
              }
            />
          )}
        </div>
        {profileDialog}
      </Page>
    )

  if (!colony)
    return (
      <Page title="Colony not found">
        <Link to="/isopods" className="font-semibold text-accent">
          Return to isopods
        </Link>
      </Page>
    )
  const history = colonyHistory(events, colony.id)
  const population = latestPopulation(colony, events)
  const visibleEvents = history.filter(
    (event) => kindFilter === 'All' || event.kind === kindFilter,
  )
  const lastReading = history.find(
    (event) => event.temperature != null || event.humidity != null,
  )
  return (
    <Page
      title={colony.name}
      subtitle={colony.species + (colony.morph ? ' · ' + colony.morph : '')}
      actions={
        <Button onClick={() => setProfile(colony)} variant="secondary">
          <Pencil size={16} /> Edit colony
        </Button>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/isopods"
            onClick={() => {
              setKindFilter('All')
              setDeleteError('')
            }}
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent"
          >
            <ArrowLeft size={16} /> All colonies
          </Link>
          <Badge variant={statusVariant[colony.status]}>{colony.status}</Badge>
        </div>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatCard
            label="Estimated population"
            value={population.count ?? 'Unknown'}
            icon={Users}
          />
          <StatCard
            label="Last care activity"
            value={history[0] ? dateLabel(history[0].occurredAt) : 'None'}
            icon={CalendarDays}
          />
          <StatCard
            label="Latest recorded temperature"
            value={
              measurement(
                history.find((event) => event.temperature != null)?.temperature,
                ' °C',
              ) ?? '—'
            }
            icon={Thermometer}
          />
          <StatCard
            label="Latest recorded humidity"
            value={
              measurement(
                history.find((event) => event.humidity != null)?.humidity,
                '%',
              ) ?? '—'
            }
            icon={Droplets}
          />
        </div>
        <Card
          title="Colony profile"
          description={
            population.date
              ? 'Population counted ' + dateLabel(population.date)
              : 'Population based on starting estimate; log a count to update it.'
          }
        >
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <PropertyField label="Enclosure" value={colony.enclosure} />
            <PropertyField label="Substrate" value={colony.substrate} />
            <PropertyField label="Acquired" value={colony.acquiredOn} />
            <PropertyField label="Source / breeder" value={colony.source} />
            <PropertyField
              label="Target temperature"
              value={measurement(colony.targetTemp, ' °C')}
            />
            <PropertyField
              label="Target humidity"
              value={measurement(colony.targetHumidity, '%')}
            />
            <PropertyField
              label="Starting count"
              value={colony.startingCount}
            />
            <PropertyField
              label="Last environment reading"
              value={lastReading && dateLabel(lastReading.occurredAt)}
            />
          </dl>
          {colony.notes && (
            <div className="mt-5 border-t border-border pt-4">
              <h3 className="text-sm font-semibold">Care notes</h3>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">
                {colony.notes}
              </p>
            </div>
          )}
        </Card>
        <Card
          title="Care history"
          action={
            <Button onClick={() => setEntry({})}>
              <Plus size={16} /> Log care
            </Button>
          }
        >
          <div className="mb-5 flex flex-wrap gap-2">
            {(
              [
                'Feeding',
                'Moisture check',
                'Population count',
                'Breeding',
              ] as const
            ).map((kind) => (
              <Button
                key={kind}
                variant="secondary"
                onClick={() => setEntry({ kind })}
              >
                {kind}
              </Button>
            ))}
          </div>
          <select
            className={isopodInput + ' mb-4 sm:max-w-60'}
            aria-label="Filter care history"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
          >
            {['All', ...isopodEventKinds].map((kind) => (
              <option key={kind} value={kind}>
                {kind === 'All' ? 'All activities' : kind}
              </option>
            ))}
          </select>
          {deleteError && (
            <p role="alert" className="mb-3 text-sm text-red-600">
              {deleteError}
            </p>
          )}
          {visibleEvents.length ? (
            <ul className="divide-y divide-border">
              {visibleEvents.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-wrap items-start gap-3 py-4"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                    <History size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{event.kind}</p>
                      <span className="text-xs text-muted-foreground">
                        {event.occurredAt.toLocaleString()}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs">
                      {event.count != null && (
                        <Badge>Count: {event.count}</Badge>
                      )}
                      {event.temperature != null && (
                        <Badge>{event.temperature} °C</Badge>
                      )}
                      {event.humidity != null && (
                        <Badge>{event.humidity}% RH</Badge>
                      )}
                    </div>
                    {event.notes && (
                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">
                        {event.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      className="size-11 px-0"
                      aria-label={'Edit ' + event.kind + ' entry'}
                      onClick={() => setEntry({ event })}
                    >
                      <Pencil size={16} />
                    </Button>
                    <Button
                      variant="ghost"
                      className="size-11 px-0"
                      aria-label={'Delete ' + event.kind + ' entry'}
                      disabled={!!deletingId}
                      onClick={() => void deleteEntry(event)}
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl bg-surface-muted p-5 text-sm text-muted-foreground">
              {history.length
                ? 'No entries match this activity.'
                : 'No care entries yet. Log a feeding, moisture check, population count or other observation to begin.'}
            </p>
          )}
        </Card>
      </div>
      {profileDialog}
      {entry && (
        <IsopodEventForm
          colonyId={colony.id}
          event={entry.event}
          kind={entry.kind}
          close={() => setEntry(undefined)}
          save={async (input) => {
            if (entry.event) {
              if (!(await isopodEvents.update(entry.event.id, input)))
                throw new Error('This entry no longer exists.')
            } else await isopodEvents.create(input)
            setKindFilter('All')
            await refresh()
          }}
        />
      )}
    </Page>
  )
}
