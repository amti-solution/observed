/** Public product identity. Connection settings and persisted monitoring data have independent contracts. */
export const product = {
  name: 'Observed',
  title: 'Observed · Structural Health Monitoring',
  description:
    'Custom dashboards, sensor trends, and threshold alerts for structural health monitoring.',
  tagline: 'Understand your structures.',
  audience: 'Civil engineers, contractors, and asset owners',
  themeColor: '#2D4E6F',
  language: 'en',
  locale: 'en_US',
  logo: '/logo-full.png',
  emailLogo: 'https://res.cloudinary.com/do8klrf5z/image/upload/v1795765045/logo-full_ypfg5v.png'
} as const

export function productPageTitle(title: string) {
  return `${title} · ${product.name}`
}
