import { defineWorkspaceHandler } from '~~/server/http/workspace-handler'
import { getWorkspace } from '~~/server/bootstrap/workspace'
import { resourceId, validateBody } from '~~/server/http/request-validation'
import { smtpAccountSchema } from '#shared/domain/smtp-account'

export default defineWorkspaceHandler(async event =>
  getWorkspace().email.save(await validateBody(event, smtpAccountSchema), resourceId(event))
)
