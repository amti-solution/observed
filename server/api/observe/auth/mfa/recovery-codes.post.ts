import { defineWorkspaceHandler } from '~~/server/http/workspace-handler'
import { getWorkspace } from '~~/server/bootstrap/workspace'
import { requirePrincipal } from '~~/server/http/authentication'
import { validateBody } from '~~/server/http/request-validation'
import { mfaManageSchema } from '#shared/domain/mfa'

export default defineWorkspaceHandler(async (event) => {
  const input = await validateBody(event, mfaManageSchema)
  const principal = requirePrincipal(event)

  return getWorkspace().mfa.manage(
    principal.user.id,
    principal.sessionId,
    input.password,
    input.code,
    'regenerate'
  )
})
