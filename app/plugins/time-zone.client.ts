import { configureTimeZone } from '~/core/utils/date-time'

export default defineNuxtPlugin(async () => {
  const settings = await $fetch<{ timeZone: string }>('/api/observe/auth/time-zone')
  configureTimeZone(settings.timeZone)
})
