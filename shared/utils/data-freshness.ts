import type { QueryResponse } from '../domain/query'
import type { FreshnessOptions, FreshnessStatus } from '../domain/data-freshness'

export function durationLabel(seconds: number) {
  if (seconds < 60) {
    return Math.floor(seconds) + 's'
  }

  if (seconds < 3600) {
    return Math.floor(seconds / 60) + 'm ' + Math.floor(seconds % 60) + 's'
  }

  if (seconds < 86400) {
    return Math.floor(seconds / 3600) + 'h ' + Math.floor((seconds % 3600) / 60) + 'm'
  }

  return Math.floor(seconds / 86400) + 'd ' + Math.floor((seconds % 86400) / 3600) + 'h'
}

/** Use sample timestamps, never query completion time or aggregate window boundaries. */
export function latestReading(
  result: QueryResponse,
  selection: {
    timestampField?: string
    field?: string
  },
  now: number
) {
  let latest: number | null = null
  let invalid = false
  let hasReadingField = false

  for (const row of result.rows) {
    const keys = selection.field
      ? [selection.field]
      : '_value' in row
        ? ['_value']
        : Object.keys(row)
    const excluded = [
      'time',
      '_time',
      'timestamp',
      '_start',
      '_stop',
      'table',
      'result',
      selection.timestampField
    ]
    const candidateKeys = keys.filter(key => key in row && !excluded.includes(key))
    hasReadingField ||= candidateKeys.some(key => row[key] === null || typeof row[key] === 'number')
    invalid ||= candidateKeys.some(
      key => typeof row[key] === 'number' && !Number.isFinite(row[key])
    )
    const usable = candidateKeys.some(
      key => typeof row[key] === 'number' && Number.isFinite(row[key])
    )

    if (!usable) {
      continue
    }

    const raw = selection.timestampField
      ? row[selection.timestampField]
      : (row._time ?? row.time ?? row.timestamp)
    const time =
      typeof raw === 'string' && /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(raw) ? Date.parse(raw) : NaN

    if (!Number.isFinite(time) || time > now + 1000) {
      invalid = true
      continue
    }

    latest = latest === null ? time : Math.max(latest, time)
  }

  return {
    latest,
    invalid: invalid || (result.rows.length > 0 && !hasReadingField)
  }
}

export type FreshnessReading = {
  status: FreshnessStatus
  lastSeen: string | null
  ageSeconds: number | null
  reason?: string
}

/** Advance age without rescanning query rows on every UI clock tick. */
export function advanceDataFreshness(
  reading: FreshnessReading,
  options: FreshnessOptions,
  now: number
): FreshnessReading {
  if (!reading.lastSeen) {
    return reading
  }

  const ageSeconds = Math.max(0, (now - Date.parse(reading.lastSeen)) / 1000)

  return {
    ...reading,
    ageSeconds,
    status:
      ageSeconds >= options.offlineAfter
        ? 'offline'
        : ageSeconds >= options.delayedAfter
          ? 'delayed'
          : 'live'
  }
}

export function dataFreshness(
  results: QueryResponse[],
  options: FreshnessOptions,
  now: number
): FreshnessReading {
  const unknown = (reason: string) => ({
    status: 'unknown' as const,
    lastSeen: null,
    ageSeconds: null,
    reason
  })

  if (!results.length) {
    return unknown('Run the query to check data freshness.')
  }

  const readings = results.map(result => latestReading(result, options, now))

  if (results.some(result => result.truncated)) {
    return unknown('The query is truncated. Narrow or aggregate the selection.')
  }

  if (readings.some(reading => reading.invalid)) {
    return unknown(
      'Return numeric readings with valid sample timestamps; check the selected fields and sensor clock.'
    )
  }

  const empty = readings.some(reading => reading.latest === null)

  if (
    empty
    && results.some(
      (result, index) =>
        readings[index]!.latest === null
        && (!result.timeRange
          || !Number.isFinite(Date.parse(result.timeRange.to) - Date.parse(result.timeRange.from))
          || Date.parse(result.timeRange.to) - Date.parse(result.timeRange.from)
          < options.offlineAfter * 1000)
    )
  ) {
    return unknown('No readings found. Use a query time range covering the offline duration.')
  }

  if (empty) {
    return {
      status: 'offline',
      lastSeen: null,
      ageSeconds: null
    }
  }

  const latest = Math.min(...readings.map(reading => reading.latest!))

  return advanceDataFreshness(
    {
      status: 'live',
      lastSeen: new Date(latest).toISOString(),
      ageSeconds: 0
    },
    options,
    now
  )
}
