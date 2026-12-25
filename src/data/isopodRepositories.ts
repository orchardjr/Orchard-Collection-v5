import { db } from '../db/database'
import { BaseRepository } from '../db/repositories/BaseRepository'
import { isSupabaseConfigured, requireSupabase } from '../lib/supabase'
import type { BaseRecord } from '../models/BaseRecord'
import type { IsopodColony, IsopodEvent } from '../models/Isopod'
import {
  fromSupabaseRow,
  repositoryError,
  SupabaseRepository,
} from './SupabaseRepository'

class IsopodCloudRepository<
  T extends BaseRecord,
> extends SupabaseRepository<T> {
  override async getAll(): Promise<T[]> {
    const records: T[] = []
    const pageSize = 500
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await requireSupabase()
        .from(this.table)
        .select('*')
        .order('id')
        .range(offset, offset + pageSize - 1)
      if (error) throw repositoryError('read', error)
      const rows = data ?? []
      records.push(...rows.map((row) => fromSupabaseRow<T>(row)))
      if (rows.length < pageSize) return records
    }
  }
}

export const isopodColonies = isSupabaseConfigured
  ? new IsopodCloudRepository<IsopodColony>('isopod_colonies')
  : new BaseRepository(db.isopodColonies)
export const isopodEvents = isSupabaseConfigured
  ? new IsopodCloudRepository<IsopodEvent>('isopod_events')
  : new BaseRepository(db.isopodEvents)
