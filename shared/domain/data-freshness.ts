import { z } from 'zod'

export const freshnessDefaults = {
  enabled: true,
  delayedAfter: 120,
  offlineAfter: 300,
  timestampField: '',
  field: ''
} as const

export const freshnessOptionsSchema = z
  .object({
    enabled: z.boolean().default(true),
    delayedAfter: z.number().int().min(1).max(2592000).default(120),
    offlineAfter: z.number().int().min(2).max(2592000).default(300),
    timestampField: z.string().trim().max(200).default(''),
    field: z.string().trim().max(200).default('')
  })
  .refine(value => value.offlineAfter > value.delayedAfter, {
    path: ['offlineAfter'],
    message: 'Offline duration must be greater than delayed duration.'
  })

export type FreshnessOptions = z.infer<typeof freshnessOptionsSchema>
export type FreshnessStatus = 'live' | 'delayed' | 'offline' | 'unknown'
