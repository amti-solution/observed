import { canCreateResource } from '#shared/domain/permissions'
import { defineWorkspaceHandler } from '~~/server/http/workspace-handler'
import { getWorkspace } from '~~/server/bootstrap/workspace'
import { requirePrincipal } from '~~/server/http/authentication'

export default defineWorkspaceHandler(async (event) => {
  const accounts = await getWorkspace().email.list()
  const user = requirePrincipal(event).user

  if (user.role === 'admin') {
    return accounts.map(({ id, name }) => ({
      id,
      name
    }))
  }

  const ids = new Set(
    (await getWorkspace().permissions.alerts(user)).flatMap(rule =>
      rule.smtpAccountId ? [rule.smtpAccountId] : []
    )
  )

  return accounts
    .filter(account => canCreateResource(user, 'alerts') || ids.has(account.id))
    .map(({ id, name }) => ({
      id,
      name
    }))
})
