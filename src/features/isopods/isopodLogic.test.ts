import { describe, expect, it } from 'vitest'
import type { IsopodColony, IsopodEvent } from '../../models/Isopod'
import { filterColonies, latestPopulation } from './isopodLogic'

const date = new Date('2026-12-24T12:00:00Z')
const colony: IsopodColony = {
  id: 'a',
  name: 'Dairy Cow',
  species: 'Porcellio laevis',
  morph: 'Dairy Cow',
  status: 'Active',
  enclosure: 'Bin A',
  substrate: '',
  startingCount: 15,
  source: '',
  notes: '',
  createdAt: date,
  updatedAt: date,
}
function count(
  id: string,
  number: number,
  occurredAt: string,
  colonyId = 'a',
): IsopodEvent {
  return {
    id,
    colonyId,
    kind: 'Population count',
    count: number,
    occurredAt: new Date(occurredAt),
    createdAt: date,
    updatedAt: date,
    notes: '',
  }
}

describe('isopod colony calculations', () => {
  it('uses the most recent observation, not insertion order, and keeps zero counts', () => {
    const events = [
      count('1', 0, '2026-12-23'),
      count('2', 8, '2026-12-20'),
      count('3', 55, '2026-12-24', 'b'),
    ]
    expect(latestPopulation(colony, events).count).toBe(0)
    expect(latestPopulation(colony, []).count).toBe(15)
    expect(
      latestPopulation({ ...colony, startingCount: undefined }, []).count,
    ).toBeUndefined()
  })
  it('excludes archived colonies from current results and searches across species, morph and enclosure', () => {
    const archived: IsopodColony = {
      ...colony,
      id: 'b',
      status: 'Archived',
      name: 'Assorted',
      morph: 'Mixed',
    }
    expect(filterColonies([colony, archived], 'LAEVIS', 'Current')).toEqual([
      colony,
    ])
    expect(filterColonies([colony, archived], 'mixed', 'All')).toEqual([
      archived,
    ])
    expect(filterColonies([colony, archived], 'bin a', 'Archived')).toEqual([
      archived,
    ])
  })
})
