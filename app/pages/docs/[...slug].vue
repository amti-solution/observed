<script setup lang="ts">
definePageMeta({
  layout: 'workspace',
  key: route => route.path,
  validate: async (route) => {
    const { findDocumentationPage } =
      await import('~/features/documentation/infrastructure/documentation-catalog')

    return Boolean(findDocumentationPage(route.path))
  }
})
</script>

<template>
  <DocumentationView />
</template>
