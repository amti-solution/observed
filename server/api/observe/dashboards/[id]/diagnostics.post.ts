import { defineWorkspaceHandler } from '~~/server/http/workspace-handler'
import { getWorkspace } from '~~/server/bootstrap/workspace'
import { resourceId } from '~~/server/http/request-validation'

export default defineWorkspaceHandler(async event =>
  getWorkspace().dashboards.diagnoseDashboard(
    await getWorkspace().dashboards.get(resourceId(event))
  )
)
