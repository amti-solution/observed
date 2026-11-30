<script setup lang="ts">
import type { PanelOptions } from '#shared/domain/panel'
import { freshnessDefaults } from '#shared/domain/data-freshness'

const options = defineModel<PanelOptions>({ required: true })
const freshness = computed({
  get: () => options.value.freshness ?? { ...freshnessDefaults },
  set: (value) => {
    options.value.freshness = value
  }
})

function update(key: keyof typeof freshnessDefaults, value: string | number | boolean) {
  freshness.value = {
    ...freshness.value,
    [key]: value
  }
}
</script>

<template>
  <section class="space-y-space-md border-t border-default pt-space-lg">
    <h3 class="text-sm font-semibold text-highlighted">
      Data freshness
    </h3>
    <USwitch
      :model-value="freshness.enabled"
      label="Show data status"
      @update:model-value="update('enabled', $event)"
    />
    <template v-if="freshness.enabled">
      <div class="grid grid-cols-pair gap-space-sm">
        <UFormField label="Delayed after (seconds)">
          <UInput
            :model-value="freshness.delayedAfter"
            type="number"
            :min="1"
            :max="2592000"
            placeholder="120"
            class="w-full"
            @update:model-value="update('delayedAfter', Number($event))"
          />
        </UFormField>
        <UFormField label="Offline after (seconds)">
          <UInput
            :model-value="freshness.offlineAfter"
            type="number"
            :min="2"
            :max="2592000"
            placeholder="300"
            class="w-full"
            @update:model-value="update('offlineAfter', Number($event))"
          />
        </UFormField>
      </div>
      <UFormField label="Timestamp field">
        <UInput
          :model-value="freshness.timestampField"
          placeholder="Auto: _time, time, timestamp"
          class="w-full"
          @update:model-value="update('timestampField', $event)"
        />
      </UFormField>
      <UFormField label="Reading field">
        <UInput
          :model-value="freshness.field"
          placeholder="Auto: numeric values"
          class="w-full"
          @update:model-value="update('field', $event)"
        />
      </UFormField>
      <p class="text-xs text-muted">
        Uses sample timestamps. Offline must be longer than Delayed. Historical ranges are labeled
        separately.
      </p>
    </template>
  </section>
</template>
