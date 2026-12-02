import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { accessToken } from '~~/server/http/authentication'
import { handleCors } from 'h3'
import { isAllowed, isPublicAuthRoute } from '~~/server/features/auth/domain/access-policy'

export default defineApplicationHandler(async (event) => {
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

  const principal = await getApplication().auth.authenticate(token)
  event.context.principal = principal

  if (!isAllowed(principal.user.role, path, method)) {
    throw createError({
      statusCode: 403,
      statusMessage: 'You do not have permission to perform this action'
    })
  }

  getApplication().permissions.assertRoute(principal.user, path, method)
})
