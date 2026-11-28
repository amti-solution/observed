import { WorkspaceError } from '~~/server/domain/workspace-error'

/** Keep driver details internal and preserve intentional application errors. */
export function databaseFailure(error: unknown): Error {
  if (error instanceof WorkspaceError) {
    return error
  }

  const code = (error as { code?: string } | null)?.code

  if (code === '42P01' || code === '42703') {
    return new WorkspaceError({
      statusCode: 503,
      statusMessage: 'Database schema is out of date. Restart the application to apply migrations.',
      cause: error
    })
  }

  if (code === '23505') {
    return new WorkspaceError({
      statusCode: 409,
      statusMessage: 'A record with this name or identity already exists'
    })
  }

  if (code === '23503' || code === '23001') {
    return new WorkspaceError({
      statusCode: 409,
      statusMessage: 'A referenced resource is missing or still in use. Reload and try again.'
    })
  }

  if (code === '23514' || code === '23502' || code === '22P02') {
    return new WorkspaceError({
      statusCode: 422,
      statusMessage: 'The record contains invalid values'
    })
  }

  return new WorkspaceError({
    statusCode: 503,
    statusMessage: 'Database operation failed. Try again shortly.',
    cause: error
  })
}
