import type { IsopodColony, IsopodEvent } from '../../models/Isopod'

export function colonyHistory(events: IsopodEvent[], colonyId: string) {
  return events
    .filter((event) => event.colonyId === colonyId)
    .sort(
      (a, b) =>
        b.occurredAt.getTime() - a.occurredAt.getTime() ||
        b.createdAt.getTime() - a.createdAt.getTime(),
    )
}

export function latestPopulation(colony: IsopodColony, events: IsopodEvent[]) {
  const latest = colonyHistory(events, colony.id).find(
    (event) => event.kind === 'Population count' && event.count != null,
  )
  return latest
    ? { count: latest.count, date: latest.occurredAt }
    : { count: colony.startingCount, date: undefined }
}

export function filterColonies(
  colonies: IsopodColony[],
  search: string,
  status: string,
) {
  const query = search.trim().toLowerCase()
  return colonies
    .filter(
      (colony) =>
        (status === 'All' ||
          (status === 'Current'
            ? colony.status !== 'Archived'
            : colony.status === status)) &&
        [colony.name, colony.species, colony.morph, colony.enclosure].some(
          (value) => value.toLowerCase().includes(query),
        ),
    )
    .sort((a, b) => a.name.localeCompare(b.name))
}

export function localDateTime(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
}
