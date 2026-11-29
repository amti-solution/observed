import type { ApplicationLogger } from '~~/server/domain/logging'
import type { AlertNotificationInput } from '#shared/domain/notification'
import { WorkspaceError } from '~~/server/domain/workspace-error'
import type {
  AlertEvaluation,
  AlertRuleInput,
  AlertRule,
  AlertRulePreview
} from '#shared/domain/alert-rule'

import type { DataSourceAccess, EmailAccess, Clock } from '~~/server/domain/ports'
import type { ResourceStore, AlertPersistence } from '~~/server/domain/resource-repository'
import { evaluateThreshold } from '~~/server/features/alerts/application/evaluate-threshold'
import { deliverAlertEmails } from './alert-email-delivery'

export class AlertService {
  constructor(
    private readonly repository: ResourceStore & AlertPersistence,
    private readonly dataSources: DataSourceAccess,
    private readonly email: EmailAccess,
    private readonly clock: Clock,
    private readonly timeZone = 'UTC',
    private readonly logger?: ApplicationLogger
  ) {}

  get(id: string) {
    return this.repository.get('alertRules', id)
  }

  async saveAlert(input: AlertRuleInput, id?: string, creatorId?: string) {
    await this.dataSources.validateSources([input.dataSourceId])

    if (
      input.smtpAccountId
      && !(await this.email.list()).some(account => account.id === input.smtpAccountId)
    ) {
      throw new WorkspaceError({
        statusCode: 422,
        statusMessage: 'Select an existing SMTP account'
      })
    }

    if (!id) {
      return this.repository.create('alertRules', input, creatorId)
    }

    const result = await this.repository.withLock('alert:' + id, async () => {
      const previous = await this.repository.get('alertRules', id)
      const changed = [
        'query',
        'dataSourceId',
        'range',
        'field',
        'reducer',
        'operator',
        'threshold',
        'pendingFor'
      ].some(key => previous[key as keyof AlertRuleInput] !== input[key as keyof AlertRuleInput])

      return this.repository.update(
        'alertRules',
        id,
        {
          ...input,
          ...(previous.smtpAccountId !== input.smtpAccountId ? { notifiedRecipients: [] } : {}),
          ...(changed || previous.enabled !== input.enabled ? { pendingSince: null } : {})
        },
        changed ? ['evaluation'] : []
      )
    })

    if (!result) {
      throw new WorkspaceError({
        statusCode: 409,
        statusMessage: 'Alert is being evaluated. Try again shortly.'
      })
    }

    return result
  }

  async previewAlert(
    input: Omit<AlertRuleInput, 'name' | 'enabled' | 'emailRecipients' | 'smtpAccountId'>
  ): Promise<AlertRulePreview> {
    const queryResult = await this.dataSources.query(input)

    return {
      ...evaluateThreshold(input, queryResult, this.clock.now().toISOString()),
      queryResult
    }
  }

  async evaluateAlert(id: string, scheduled = false) {
    const result = await this.repository.withLock('alert:' + id, async () => {
      const rule = await this.repository.get('alertRules', id)

      if (scheduled && !this.isDue(rule)) {
        return undefined
      }

      const previousState = rule.evaluation?.state ?? null
      let evaluation: AlertEvaluation
      const time = this.clock.now().toISOString()

      try {
        evaluation = evaluateThreshold(rule, await this.dataSources.query(rule), time)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Query failed'
        evaluation = {
          time,
          value: null,
          state: 'error',
          message
        }
      }

      let pendingSince = rule.pendingSince ?? null

      if (evaluation.state === 'firing' && rule.pendingFor) {
        pendingSince ??= time

        if (Date.parse(time) - Date.parse(pendingSince) < rule.pendingFor * 1000) {
          evaluation.state = 'pending'
        }
      } else {
        pendingSince = null
      }

      let notifiedRecipients = rule.notifiedRecipients ?? []
      const firing = evaluation.state === 'firing'
      let notification: AlertNotificationInput | undefined
      let notificationFiring = rule.notificationFiring ?? false

      if (
        rule.enabled
        && (!rule.muteUntil || Date.parse(rule.muteUntil) <= this.clock.now().getTime())
        && (firing || evaluation.state === 'normal')
      ) {
        if (firing !== notificationFiring) {
          const source = (await this.dataSources.listSources()).find(
            source => source.id === rule.dataSourceId
          )
          notification = {
            alertRuleId: id,
            alertName: rule.name,
            sourceName: source?.name ?? rule.dataSourceId,
            state: firing ? 'firing' : 'recovered',
            value: evaluation.value,
            threshold: rule.threshold,
            operator: rule.operator,
            severity: rule.severity,
            summary: rule.summary,
            occurredAt: evaluation.time
          }
          notificationFiring = firing
        }

        if (rule.smtpAccountId && rule.emailRecipients?.length) {
          const source = (await this.dataSources.listSources()).find(
            source => source.id === rule.dataSourceId
          )
          const delivery = await deliverAlertEmails(
            rule,
            evaluation,
            source?.name ?? rule.dataSourceId,
            this.email,
            this.timeZone
          )
          notifiedRecipients = delivery.notifiedRecipients

          if (delivery.deliveryError) {
            evaluation.deliveryError = delivery.deliveryError
          }
        } else {
          notifiedRecipients = []
        }
      }

      await this.repository.saveAlertEvaluation(
        id,
        {
          notificationFiring,
          evaluation,
          pendingSince,
          evaluationHistory: [evaluation, ...(rule.evaluationHistory ?? [])].slice(0, 50),
          notifiedRecipients
        },
        notification
      )

      this.logger?.write(
        evaluation.state === 'error' || evaluation.deliveryError ? 'warn' : 'info',
        'alert.evaluated',
        {
          alertId: id,
          sourceId: rule.dataSourceId,
          state: evaluation.state,
          value: evaluation.value,
          threshold: rule.threshold,
          scheduled,
          deliveryFailed: Boolean(evaluation.deliveryError),
          deliveredRecipients: notifiedRecipients.length
        }
      )

      if (previousState !== evaluation.state) {
        this.logger?.write('info', 'alert.state_changed', {
          alertId: id,
          previousState,
          state: evaluation.state
        })
      }

      return evaluation
    })

    if (!result && !scheduled) {
      throw new WorkspaceError({
        statusCode: 409,
        statusMessage: 'Alert is already being evaluated'
      })
    }

    return result
  }

  private isDue(rule: AlertRule) {
    return (
      rule.enabled
      && (!rule.evaluation
        || this.clock.now().getTime() - Date.parse(rule.evaluation.time) >= rule.interval * 1000)
    )
  }

  async deleteAlert(id: string) {
    const removed = await this.repository.withLock('alert:' + id, async () => {
      await this.repository.delete('alertRules', id)

      return true
    })

    if (!removed) {
      throw new WorkspaceError({
        statusCode: 409,
        statusMessage: 'Alert is being evaluated. Try again shortly.'
      })
    }
  }

  async evaluateDueAlerts() {
    const due = await this.repository.dueAlerts(this.clock.now())

    for (let offset = 0; offset < due.length; offset += 4) {
      const batch = due.slice(offset, offset + 4)
      const outcomes = await Promise.allSettled(
        batch.map(rule => this.evaluateAlert(rule.id, true))
      )
      outcomes.forEach((outcome, index) => {
        if (outcome.status === 'rejected') {
          this.logger?.write('error', 'alert.evaluation_failed', {
            alertId: batch[index]!.id,
            error: outcome.reason
          })
        }
      })
    }
  }

  list() {
    return this.repository.list('alertRules')
  }
}
