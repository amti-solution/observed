<script setup lang="ts">
import { documentation } from '../infrastructure/documentation-catalog'

const route = useRoute()
const path = route.path.replace(/\/$/, '')
const home = path === '/docs'
const page = documentation.find(item => item.path === path)

if (!home && !page) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Documentation page not found'
  })
}

const search = ref('')
const selected = ref(page?.path)
const pages = documentation.filter(item => item.markdown && item.path !== '/docs')
const sections = [
  'Overview',
  'User guides',
  'Installation',
  'Configuration',
  'Operations',
  'Architecture',
  'Development',
  'Reference',
  'AI agents'
]
const groups = computed(() =>
  sections
    .map(title => ({
      title,
      pages: pages.filter(
        item =>
          item.section === title && item.searchable.includes(search.value.trim().toLowerCase())
      )
    }))
    .filter(group => group.pages.length)
)
const heading = home ? 'Documentation' : page!.title
usePageSeo(
  heading,
  home
    ? 'Guides and references for using and administering Observed.'
    : page!.description || heading
)
useBreadcrumbTitle(heading)
</script>

<template>
  <WorkspacePage
    compact
    :title="heading"
    icon="i-lucide-book-open"
  >
    <template #actions>
      <UInput
        v-if="home"
        v-model="search"
        icon="i-lucide-search"
        placeholder="Search documentation"
        aria-label="Search documentation"
        class="w-full sm:w-search"
      />
      <template v-else>
        <USelectMenu
          v-model="selected"
          :items="pages"
          value-key="path"
          label-key="title"
          placeholder="Open a page"
          aria-label="Open documentation page"
          class="w-full sm:w-search"
          @update:model-value="navigateTo($event!)"
        />
        <UButton
          to="/docs"
          label="All documentation"
          icon="i-lucide-arrow-left"
          color="neutral"
          variant="outline"
          size="sm"
        />
      </template>
    </template>
    <template v-if="home">
      <p class="text-sm text-muted">
        Guides and references for using Observed.
      </p>
      <UEmpty
        v-if="!groups.length"
        icon="i-lucide-search"
        title="No matching documents"
        description="Try another search term."
      />
      <UPageColumns
        v-else
        class="gap-space-lg"
      >
        <UCard
          v-for="group in groups"
          :key="group.title"
          class="mb-space-lg break-inside-avoid"
          :ui="{ header: 'px-space-lg py-space-md', body: 'p-space-sm' }"
        >
          <template #header>
            <h2 class="font-heading text-sm font-semibold">
              {{ group.title }}
            </h2>
          </template>
          <ul class="space-y-space-xxs">
            <li
              v-for="item in group.pages"
              :key="item.file"
            >
              <ULink
                :to="item.path"
                class="group flex items-start gap-space-md rounded-md p-space-md hover:bg-elevated focus-visible:outline-primary"
              >
                <UIcon
                  name="i-lucide-file-text"
                  class="mt-space-xxs size-icon-md shrink-none text-muted group-hover:text-primary"
                />
                <div class="min-w-none">
                  <p
                    class="text-sm font-medium text-highlighted group-hover:text-primary"
                  >{{ item.title }}</p>
                  <p
                    class="line-clamp-summary mt-space-xs text-xs text-muted"
                  >{{ item.description }}</p>
                </div>
              </ULink>
            </li>
          </ul>
        </UCard>
      </UPageColumns>
    </template>
    <div
      v-else-if="page"
      class="documentation-reader"
    >
      <UBadge
        :label="page.section"
        color="neutral"
        variant="subtle"
        class="mb-space-xl"
      />
      <DocumentationArticle :page="page" />
    </div>
  </WorkspacePage>
</template>
