import { defineWorkspaceHandler } from '~~/server/http/workspace-handler'
import { getWorkspace } from '~~/server/bootstrap/workspace'
import { requirePrincipal } from '~~/server/http/authentication'
import { validateBody } from '~~/server/http/request-validation'
import { mfaPasswordSchema } from '#shared/domain/mfa'

export default defineWorkspaceHandler(async (event) => {
  const input = await validateBody(event, mfaPasswordSchema)

  return getWorkspace().mfa.enroll(requirePrincipal(event).user.id, input.password)
})
