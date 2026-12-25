import type { BaseRecord } from './BaseRecord'

export const isopodStatuses = ['Active', 'Monitoring', 'Archived'] as const
export type IsopodStatus = (typeof isopodStatuses)[number]

export interface IsopodColony extends BaseRecord {
  name: string
  species: string
  morph: string
  status: IsopodStatus
  source: string
  acquiredOn?: string
  enclosure: string
  substrate: string
  startingCount?: number
  targetTemp?: number
  targetHumidity?: number
  notes: string
}

export const isopodEventKinds = [
  'Feeding',
  'Moisture check',
  'Maintenance',
  'Population count',
  'Breeding',
  'Observation',
] as const
export type IsopodEventKind = (typeof isopodEventKinds)[number]

export interface IsopodEvent extends BaseRecord {
  colonyId: string
  kind: IsopodEventKind
  occurredAt: Date
  temperature?: number
  humidity?: number
  count?: number
  notes: string
}
