import { defineWorkspaceHandler } from '~~/server/http/workspace-handler'
import { getWorkspace } from '~~/server/bootstrap/workspace'
import { accessToken } from '~~/server/http/authentication'
import { handleCors } from 'h3'
import { isAllowed, isPublicAuthRoute } from '~~/server/features/auth/domain/access-policy'

export default defineWorkspaceHandler(async (event) => {
  const pathname = getRequestURL(event).pathname

  if (!pathname.startsWith('/api/observe/')) {
    return
  }

  setResponseHeader(event, 'Cache-Control', 'no-store')
  const method = getMethod(event)

  if (
    handleCors(event, {
      origin: () => true,
      credentials: true,
      methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: '*',
      exposeHeaders: []
    })
  ) {
    return
  }

  const path = pathname.slice('/api/observe/'.length).replace(/\/$/, '')

  if (isPublicAuthRoute(path, method)) {
    return
  }

  const token = accessToken(event)

  if (!token) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Authentication required'
    })
  }

  const principal = await getWorkspace().auth.authenticate(token)
  event.context.principal = principal

  if (!isAllowed(principal.user.role, path, method)) {
    throw createError({
      statusCode: 403,
      statusMessage: 'You do not have permission to perform this action'
    })
  }

  getWorkspace().permissions.assertRoute(principal.user, path, method)
})
