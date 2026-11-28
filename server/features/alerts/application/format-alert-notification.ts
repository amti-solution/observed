import { renderAlertEmail } from './alert-email-template'
import { product } from '#shared/config/product'
import type { AlertEvaluation, AlertRuleInput } from '#shared/domain/alert-rule'
import type { EmailMessage } from '~~/server/domain/ports'

const operators = {
  gt: '>',
  gte: '≥',
  lt: '<',
  lte: '≤'
} as const
const numbers = new Intl.NumberFormat('en', { maximumSignificantDigits: 6 })
const singleLine = (value: string) => value.replace(/\s+/g, ' ').trim()

/** Multipart email content. User-controlled values are never inserted as raw HTML or headers. */
export function formatAlertNotification(
  rule: Pick<AlertRuleInput, 'name' | 'summary' | 'severity' | 'operator' | 'threshold'>,
  evaluation: Pick<AlertEvaluation, 'state' | 'value' | 'time'>,
  sourceName: string,
  options: {
    example?: boolean
    timeZone?: string
    recipient?: string
  } = {}
): EmailMessage {
  const firing = evaluation.state === 'firing'
  const status = firing ? 'Firing' : 'Recovered'
  const title = singleLine(rule.name)
  const description = firing ? 'The alert condition is active.' : 'The alert condition has cleared.'
  const value = evaluation.value === null ? '—' : numbers.format(evaluation.value)
  const threshold = `${operators[rule.operator]} ${numbers.format(rule.threshold)}`
  const source = singleLine(sourceName)
  const timeZone = options.timeZone ?? 'UTC'
  const date = new Date(evaluation.time)
  const day = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(date)
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).format(date)
  const eventTime = `${day}, ${time} ${timeZone}`
  const severity = rule.severity
    ? rule.severity[0]!.toUpperCase() + rule.severity.slice(1)
    : undefined
  const summary = rule.summary?.trim() || undefined
  const rows = [
    ['Alert', title],
    ['Data source', source],
    ['Current value', value],
    ['Threshold', threshold],
    ['Event time', eventTime],
    ...(severity ? [['Severity', severity]] : [])
  ]
  const example = options.example === true
  const recipient = options.recipient ? singleLine(options.recipient) : undefined
  const delivery = recipient
    ? `Sent to ${recipient} by ${product.name}.`
    : `Sent by ${product.name}.`

  return {
    subject: `[${product.name}] ${example ? '[TEST] ' : ''}${status}: ${title}`,
    text: [
      `${status} · ${product.name}`,
      description,
      '',
      ...rows.map(([label, value]) => `${label}: ${value}`),
      ...(summary ? ['', 'Summary:', summary] : []),
      '',
      delivery,
      'This is an automated alert notification. Please do not reply to this email.'
    ].join('\n'),
    html: renderAlertEmail({
      brand: product.name,
      logoUrl: product.emailLogo,
      recipient,
      status,
      title,
      description,
      value,
      threshold,
      source,
      eventTime,
      severity,
      summary,
      example
    })
  }
}
