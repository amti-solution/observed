<script setup lang="ts">
import { formatDateTime } from '~/core/utils/date-time'

const { snapshot, loading, busy, markRead } = useAlertNotifications()
const open = ref(false)
const operators = { gt: '>', gte: '≥', lt: '<', lte: '≤' }
const number = (value: number | null) => value === null ? '—' : new Intl.NumberFormat('en', { maximumSignificantDigits: 6 }).format(value)
</script>

<template>
  <UPopover
    v-model:open="open"
    :content="{ align: 'end', collisionPadding: 12 }"
    :ui="{ content: 'w-notification-panel' }"
  >
    <UChip
      :show="snapshot.unread > 0"
      :text="snapshot.unread > 99 ? '99+' : snapshot.unread"
      color="error"
      size="lg"
    >
      <UButton
        size="sm"
        icon="i-lucide-bell"
        aria-label="Notifications"
        color="neutral"
        variant="outline"
        class="rounded-full"
        square
      />
    </UChip>
    <template #content>
      <section aria-label="Alert notifications">
        <header class="flex items-center justify-between gap-space-md border-b border-default px-space-lg py-space-md">
          <h2 class="text-sm font-semibold text-highlighted">
            Notifications
          </h2>
          <UButton
            label="Mark all read"
            size="xs"
            color="neutral"
            variant="ghost"
            :disabled="!snapshot.unread || busy"
            @click="markRead()"
          />
        </header>
        <div class="max-h-notification-list overflow-y-auto overscroll-y-contain">
          <p
            v-if="loading && !snapshot.items.length"
            class="p-space-lg text-sm text-muted"
          >
            Loading notifications…
          </p>
          <p
            v-else-if="!snapshot.items.length"
            class="p-space-lg text-sm text-muted"
          >
            No notifications yet.
          </p>
          <ul
            v-else
            class="divide-y divide-default"
          >
            <li
              v-for="item in snapshot.items"
              :key="item.id"
              class="flex items-start gap-space-md bg-default px-space-lg py-space-md"
            >
              <span
                class="flex size-control-sm shrink-none items-center justify-center rounded-full"
                :class="item.state === 'firing' ? 'bg-error/10 text-error' : 'bg-success/10 text-success'"
              >
                <UIcon
                  :name="item.state === 'firing' ? 'i-lucide-bell-ring' : 'i-lucide-check'"
                  class="size-icon-sm"
                />
              </span>
              <div class="min-w-none flex-fill space-y-space-sm">
                <div class="flex items-start justify-between gap-space-sm">
                  <div class="min-w-none flex-fill">
                    <p class="text-sm font-semibold break-words text-highlighted">
                      {{ item.alertName }}
                    </p>
                    <p
                      class="mt-space-xxs truncate text-xs text-muted"
                      :title="item.sourceName"
                    >
                      {{ item.sourceName }}
                    </p>
                  </div>
                  <UBadge
                    :label="item.state === 'firing' ? 'Firing' : 'Recovered'"
                    :color="item.state === 'firing' ? 'error' : 'success'"
                    variant="subtle"
                    size="sm"
                    class="shrink-none"
                  />
                </div>
                <dl class="grid grid-cols-pair gap-space-md rounded-md bg-muted px-space-md py-space-sm">
                  <div class="min-w-none">
                    <dt class="text-xs text-muted">
                      Current value
                    </dt>
                    <dd class="mt-space-xxs text-sm font-medium break-words text-highlighted tabular-nums">
                      {{ number(item.value) }}
                    </dd>
                  </div>
                  <div class="min-w-none">
                    <dt class="text-xs text-muted">
                      Threshold
                    </dt>
                    <dd class="mt-space-xxs text-sm font-medium break-words text-highlighted tabular-nums">
                      {{ operators[item.operator] }} {{ number(item.threshold) }}
                    </dd>
                  </div>
                </dl>
                <p
                  v-if="item.summary"
                  class="line-clamp-summary text-xs break-words text-muted"
                  :title="item.summary"
                >
                  {{ item.summary }}
                </p>
                <div class="flex items-center justify-between gap-space-sm">
                  <time
                    :datetime="item.occurredAt"
                    :title="formatDateTime(item.occurredAt)"
                    class="min-w-none text-xs text-dimmed"
                  >{{ formatDateTime(item.occurredAt, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) }}</time>
                  <UTooltip
                    v-if="!item.readAt"
                    text="Mark as read"
                  >
                    <UButton
                      icon="i-lucide-check-check"
                      aria-label="Mark as read"
                      size="xs"
                      color="neutral"
                      variant="ghost"
                      :disabled="busy"
                      square
                      @click="markRead(item)"
                    />
                  </UTooltip>
                  <span
                    v-else
                    class="text-xs text-dimmed"
                  >Read</span>
                </div>
              </div>
            </li>
          </ul>
        </div>
      </section>
    </template>
  </UPopover>
</template>
