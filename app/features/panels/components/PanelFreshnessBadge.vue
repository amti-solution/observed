<script setup lang="ts">
import { useNow } from '@vueuse/core'
import type { QueryResponse } from '#shared/domain/query'
import type { FreshnessOptions } from '#shared/domain/data-freshness'
import { freshnessDefaults } from '#shared/domain/data-freshness'
import { dataFreshness, advanceDataFreshness, durationLabel } from '#shared/utils/data-freshness'
import { formatDateTime } from '~/core/utils/date-time'

const props = defineProps<{
  results: QueryResponse[]
  options?: FreshnessOptions
  unavailable?: boolean
  loading?: boolean
  historical?: boolean
}>()
const now = useNow({ interval: 1000 })
// Inspect rows only when results/settings change; clock ticks advance a cached timestamp.
const checked = computed(() =>
  dataFreshness(props.results, props.options ?? freshnessDefaults, Date.now())
)
const freshness = computed(() =>
  advanceDataFreshness(checked.value, props.options ?? freshnessDefaults, now.value.getTime())
)
const display = computed(() => {
  if (props.historical) {
    return {
      label: 'Historical',
      color: 'neutral' as const,
      detail: 'Historical data does not indicate current sensor availability.'
    }
  }

  if (props.unavailable) {
    return {
      label: 'Unavailable',
      color: 'neutral' as const,
      detail: 'The query could not be checked. This does not indicate a sensor outage.'
    }
  }

  if (props.loading && !props.results.length) {
    return {
      label: 'Checking',
      color: 'neutral' as const,
      detail: 'Checking the latest readings.'
    }
  }

  const states = {
    live: ['Live', 'success'],
    delayed: ['Delayed', 'warning'],
    offline: ['Offline', 'error'],
    unknown: ['Unknown', 'neutral']
  } as const
  const [label, color] = states[freshness.value.status]
  const reading = freshness.value.lastSeen
    ? 'Last reading: '
    + formatDateTime(freshness.value.lastSeen)
    + ' · '
    + durationLabel(freshness.value.ageSeconds!)
    + ' ago.'
    : 'No valid readings in the queried window.'

  return {
    label,
    color,
    detail: freshness.value.reason ?? reading
  }
})
</script>

<template>
  <UTooltip
    v-if="options?.enabled !== false"
    :text="display.detail"
  >
    <UBadge
      :label="display.label"
      :color="display.color"
      variant="subtle"
      size="sm"
      class="min-w-none max-w-full shrink-none text-xs"
      :ui="{ label: 'truncate' }"
      tabindex="0"
      data-data-freshness
      :aria-label="'Data status: ' + display.label + '. ' + display.detail"
    />
  </UTooltip>
</template>
