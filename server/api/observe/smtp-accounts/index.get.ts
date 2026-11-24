import { defineWorkspaceHandler } from '~~/server/http/workspace-handler'
import { getWorkspace } from '~~/server/bootstrap/workspace'

export default defineWorkspaceHandler(() => getWorkspace().email.list())
