/** Public documentation pages are separate from authenticated application screens. */
export function isDocumentationRoute(path: string) {
  return path === '/docs' || path.startsWith('/docs/')
}
