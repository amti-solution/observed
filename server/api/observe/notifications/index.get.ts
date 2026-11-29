import { notificationCursor } from '#shared/domain/notification'
import { defineWorkspaceHandler } from '~~/server/http/workspace-handler'
import { requirePrincipal } from '~~/server/http/authentication'
import { getWorkspace } from '~~/server/bootstrap/workspace'

export default defineWorkspaceHandler((event) => {
  const query = getQuery(event)

  if (query.history !== undefined) {
    const cursor = notificationCursor.optional().safeParse(query.before)

    if (query.history !== 'true' || !cursor.success || query.after !== undefined) {
      throw createError({
        statusCode: 422,
        statusMessage: 'Invalid notification history cursor'
      })
    }

    return getWorkspace().notifications.page(requirePrincipal(event).user.id, cursor.data)
  }

  if (query.before !== undefined) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Use history=true to load older notifications'
    })
  }

  const after = query.after
  const parsed = notificationCursor.safeParse(after ?? '0')

  if (!parsed.success) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Invalid notification cursor'
    })
  }

  return getWorkspace().notifications.update(
    requirePrincipal(event).user.id,
    after === undefined ? undefined : parsed.data
  )
})
