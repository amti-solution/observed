import { defineWorkspaceHandler } from '~~/server/http/workspace-handler'
import { getWorkspace } from '~~/server/bootstrap/workspace'
import { clientIp, writeSession } from '~~/server/http/authentication'
import { validateBody } from '~~/server/http/request-validation'
import { mfaSignInSchema } from '#shared/domain/mfa'

export default defineWorkspaceHandler(async (event) => {
  const input = await validateBody(event, mfaSignInSchema)

  return writeSession(
    event,
    await getWorkspace().auth.completeMfaSignIn(
      input.challengeToken,
      input.code,
      clientIp(event),
      getHeader(event, 'user-agent') || 'Unknown browser'
    )
  )
})
