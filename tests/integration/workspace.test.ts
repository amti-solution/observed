import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import pg from 'pg'
import { PostgresDatabase } from '~~/server/platform/database/database'
import { PostgresWorkspaceRepository } from '~~/server/platform/database/workspace.repository'
import { DataSourceService } from '~~/server/features/data-sources/application/data-source.service'
import { SmtpAccountService } from '~~/server/features/email/application/smtp-account.service'
import { CredentialVault } from '~~/server/platform/security/credential-vault'

const connection = process.env.TEST_DATABASE_URL
if (!connection || !new URL(connection).pathname.endsWith('_test')) throw new Error('Set TEST_DATABASE_URL to an isolated database ending in _test')
const conflict = (error: unknown) => (error as { statusCode: number }).statusCode === 409

test('relational workspace CRUD, foreign keys, snapshots and concurrent revision protection', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const database = new PostgresDatabase(connection!)
  const repository = new PostgresWorkspaceRepository(database)
  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    const vault = new CredentialVault(randomBytes(32).toString('base64'))
    const sources = new DataSourceService(repository, vault, { query: async () => ({ rows: [{ value: 42 }], columns: ['value'], duration: 1, truncated: false }) })
    const email = new SmtpAccountService(repository, vault, { send: async () => {}, verify: async () => {} })
    const source = await sources.saveSource({ name: 'Metrics', url: 'http://influx.example.test:8086', queryLanguage: 'flux', organization: 'test', database: 'metrics', secret: 'private-source-token' })
    const destination = await email.save({ name: 'Operations', host: 'smtp.example.test', port: 587, security: 'starttls', username: 'alerts@example.test', password: 'private-smtp-password', fromAddress: 'alerts@example.test', fromName: 'Observed' })
    assert.equal(source.hasSecret, true)
    assert.equal(destination.hasPassword, true)
    assert.equal('ciphertext' in source, false)
    const stored = await pool.query('SELECT credential_ciphertext FROM observe.data_sources')
    assert.notEqual(stored.rows[0].credential_ciphertext, 'private-source-token')
    const sectionId = randomUUID()
    const dashboard = await repository.create('dashboards', { name: 'Overview', description: '', folder: 'Infrastructure', tags: ['host'], range: '1h', refresh: 15, revision: 1, sections: [{ id: sectionId, title: 'Hosts', y: 0, collapsed: true }], panels: [{ id: randomUUID(), title: 'CPU', type: 'line', span: 6, sectionId, y: 1, dataSourceId: source.id, query: 'cpu', additionalQueries: [] }] })
    const storedDashboard = await repository.get('dashboards', dashboard.id)
    assert.equal(storedDashboard.sections?.[0]?.collapsed, true)
    assert.equal(storedDashboard.panels[0]?.sectionId, sectionId)
    assert.equal((await repository.list('dashboardFolders'))[0]?.name, 'Infrastructure')
    assert.equal(await repository.isReferenced('dataSources', source.id), true)
    await assert.rejects(repository.delete('dataSources', source.id), conflict)
    const revised = await repository.saveDashboard(dashboard.id, { ...dashboard, name: 'Updated' })
    assert.equal(revised.revision, 2)
    assert.equal((await repository.versions(dashboard.id))[0]?.snapshot.name, 'Overview')
    await assert.rejects(repository.saveDashboard(dashboard.id, { ...dashboard, name: 'Stale' }), conflict)
    const writes = await Promise.allSettled([
      repository.saveDashboard(dashboard.id, { ...revised, name: 'First write' }),
      repository.saveDashboard(dashboard.id, { ...revised, name: 'Second write' })
    ])
    assert.equal(writes.filter(result => result.status === 'fulfilled').length, 1)
    assert.equal(writes.filter(result => result.status === 'rejected' && conflict(result.reason)).length, 1)
    const rule = await repository.create('alertRules', { name: 'CPU above 80', dataSourceId: source.id, query: 'cpu', range: '5m', enabled: true, interval: 60, threshold: 80, operator: 'gt', reducer: 'last', field: 'value', smtpAccountId: destination.id, emailRecipients: ['engineer@example.test'] })
    assert.equal((await repository.dueAlerts(new Date(Date.now() + 1000))).length, 1)
    await assert.rejects(repository.delete('smtpAccounts', destination.id), conflict)
    await repository.update('alertRules', rule.id, { evaluation: { state: 'normal', value: 10, time: new Date().toISOString() } })
    assert.equal((await repository.dueAlerts(new Date())).length, 0)
    const folders = await repository.list('dashboardFolders')
    await assert.rejects(repository.delete('dashboardFolders', folders[0]!.id), conflict)
    await repository.delete('alertRules', rule.id)
    await repository.delete('dashboards', dashboard.id)
    assert.equal((await repository.versions(dashboard.id)).length, 0)
    await repository.delete('dataSources', source.id)
    await repository.delete('smtpAccounts', destination.id)
    await repository.delete('dashboardFolders', folders[0]!.id)
    assert.deepEqual(await repository.list('dataSources'), [])
  } finally {
    await database.close()
    await pool.end()
  }
})

test('email migration discards the retired channel while preserving rules, encrypted sources and identity', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const database = new PostgresDatabase(connection!)
  let upgraded: PostgresDatabase | undefined
  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    await database.ready()
    const records = new PostgresWorkspaceRepository(database)
    const source = await records.create('dataSources', { name: 'Metrics', url: 'http://influx.example.test', queryLanguage: 'flux', database: 'metrics', ciphertext: 'encrypted-source' })
    const rule = await records.create('alertRules', { name: 'Tilt', dataSourceId: source.id, query: 'tilt', range: '1h', enabled: false, interval: 60, smtpAccountId: null, emailRecipients: [], operator: 'gt', reducer: 'last', field: '_value', threshold: 0.5, notificationFiring: true })
    const userId = randomUUID()
    await pool.query('INSERT INTO observe.users(id,email,name,role) VALUES($1,\'existing@example.test\',\'Existing\',\'admin\')', [userId])
    await pool.query(`DELETE FROM observe.schema_migrations WHERE version=11;
      ALTER TABLE observe.alert_rules DROP COLUMN smtp_account_id;
      CREATE TABLE observe.telegram_destinations(id uuid PRIMARY KEY);
      CREATE TABLE observe.alert_rule_destinations(alert_rule_id uuid REFERENCES observe.alert_rules(id), telegram_destination_id uuid REFERENCES observe.telegram_destinations(id));
      UPDATE observe.alert_rules SET configuration=configuration || '{"telegramDestinationIds":["old-id"]}'::jsonb, runtime=runtime || '{"notifiedDestinations":["old-id"]}'::jsonb;`)
    await database.close()
    upgraded = new PostgresDatabase(connection!)
    await upgraded.ready()
    const updated = await new PostgresWorkspaceRepository(upgraded).get('alertRules', rule.id)
    assert.deepEqual(updated.emailRecipients, [])
    assert.equal(updated.smtpAccountId, null)
    assert.equal(updated.notificationFiring, true)
    assert.equal('telegramDestinationIds' in updated, false)
    assert.equal('notifiedDestinations' in updated, false)
    assert.equal((await pool.query('SELECT to_regclass(\'observe.telegram_destinations\') AS retired')).rows[0].retired, null)
    assert.equal((await pool.query('SELECT id FROM observe.users')).rows[0].id, userId)
    assert.equal((await new PostgresWorkspaceRepository(upgraded).get('dataSources', source.id)).ciphertext, 'encrypted-source')
  } finally {
    await upgraded?.close()
    await database.close().catch(() => {})
    await pool.end()
  }
})
