<script setup lang="ts">
import {
  ProseH1,
  ProseH2,
  ProseH3,
  ProseH4,
  ProseP,
  ProseA,
  ProseUl,
  ProseOl,
  ProseLi,
  ProsePre,
  ProseCode,
  ProseTable,
  ProseThead,
  ProseTbody,
  ProseTr,
  ProseTh,
  ProseTd,
  ProseBlockquote,
  ProseHr,
  ProseStrong,
  ProseEm
} from '#components'
import { Markdown } from '@comark/vue'
import security from '@comark/vue/plugins/security'
import mermaid, { Mermaid } from '@comark/vue/plugins/mermaid'
import type { NodeTransform } from 'comark'
import type { DocumentationPage } from '../domain/catalog'
import { resolveDocumentationLink } from '../domain/catalog'
import { documentation } from '../infrastructure/documentation-catalog'

const props = defineProps<{ page: DocumentationPage }>()
const components = {
  h1: ProseH1,
  h2: ProseH2,
  h3: ProseH3,
  h4: ProseH4,
  p: ProseP,
  a: ProseA,
  ul: ProseUl,
  ol: ProseOl,
  li: ProseLi,
  pre: ProsePre,
  code: ProseCode,
  table: ProseTable,
  thead: ProseThead,
  tbody: ProseTbody,
  tr: ProseTr,
  th: ProseTh,
  td: ProseTd,
  blockquote: ProseBlockquote,
  hr: ProseHr,
  strong: ProseStrong,
  em: ProseEm,
  mermaid: Mermaid
}
const plugins = [
  security({
    allowedTags: [
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'p',
      'a',
      'ul',
      'ol',
      'li',
      'pre',
      'code',
      'table',
      'thead',
      'tbody',
      'tr',
      'th',
      'td',
      'blockquote',
      'hr',
      'strong',
      'em',
      'span',
      'br',
      'del',
      'img',
      'mermaid',
      'div'
    ]
  }),
  mermaid({
    theme: 'github-light',
    themeDark: 'github-dark'
  })
]
const transformNode: NodeTransform = ({ tag, props: attributes }) => {
  if (tag === 'a' && typeof attributes.href === 'string') {
    const href = resolveDocumentationLink(attributes.href, props.page.file, documentation)

    return {
      props: {
        ...attributes,
        href
      }
    }
  }
}
</script>

<template>
  <article
    class="documentation-article min-w-none"
    aria-label="Document content"
  >
    <Suspense>
      <Markdown
        :key="page.file"
        :value="page.body"
        :components="components"
        :plugins="plugins"
        :transform-node="transformNode"
      />
      <template #fallback>
        <div
          class="space-y-space-md"
          role="status"
          aria-label="Loading documentation"
        >
          <USkeleton class="h-control-md w-full" />
          <USkeleton class="h-control-md w-full" />
          <USkeleton class="h-control-md w-summary max-w-full" />
        </div>
      </template>
    </Suspense>
  </article>
</template>
