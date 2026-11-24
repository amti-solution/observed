import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'

const connection = process.env.PERMISSION_TEST_DATABASE_URL

test('production forms save sources, destinations, imported dashboards and paused alerts through the API', { skip: !connection, timeout: 120000 }, async () => {
  assert.ok(new URL(connection).pathname.endsWith('_test'))
  const browser = await chromium.launch(launchOptions)
  const influx = createServer((request, response) => {
    request.resume()
    request.on('end', () => {
      response.writeHead(200, { 'Content-Type': 'text/csv' })
      response.end('#datatype,string,long,dateTime:RFC3339,double\n,result,table,_time,_value\n,,0,' + new Date().toISOString() + ',0.28\n')
    })
  })
  await new Promise(resolve => influx.listen(0, '127.0.0.1', resolve))
  const cleanup = []
  let context
  try {
    context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
    const api = async (path, method = 'GET', data) => {
      const response = await context.request.fetch(baseUrl + '/api/observe/' + path, { method, ...(data === undefined ? {} : { data }) })
      assert.ok(response.ok(), path + ': ' + await response.text())
      const body = await response.text()
      return body ? JSON.parse(body) : undefined
    }
    const config = await api('auth/config')
    await api('auth/' + (config.setupRequired ? 'setup' : 'sign-in'), 'POST', { email: 'notifications@example.test', password: 'notification-test-password', ...(config.setupRequired ? { name: 'Production engineer' } : {}) })
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await page.goto(baseUrl + '/configuration')
    await page.getByRole('button', { name: 'Add data source', exact: true }).first().click()
    const sourceDialog = page.getByRole('dialog', { name: 'Add data source', exact: true })
    const sourceName = 'Production bridge sensors ' + randomUUID().slice(0, 8)
    await sourceDialog.getByRole('textbox', { name: /^Name/ }).fill(sourceName)
    await sourceDialog.getByRole('textbox', { name: /^URL/ }).fill('http://127.0.0.1:' + influx.address().port)
    await sourceDialog.getByRole('textbox', { name: /^Organization/ }).fill('bridge-monitoring')
    await sourceDialog.getByRole('textbox', { name: /^Default bucket/ }).fill('bridge-sensors')
    await sourceDialog.getByLabel('API token', { exact: false }).fill('qa-only-influx-token')
    await sourceDialog.getByRole('button', { name: 'Save data source', exact: true }).click()
    await sourceDialog.waitFor({ state: 'hidden' })
    const source = (await api('data-sources')).find(item => item.name === sourceName)
    assert.ok(source?.hasSecret)
    cleanup.push('data-sources/' + source.id)
    await page.getByRole('heading', { name: sourceName, exact: true }).click()
    const editSource = page.getByRole('dialog', { name: 'Edit data source', exact: true })
    await editSource.getByRole('textbox', { name: /^Name/ }).fill(sourceName + ' edited')
    await editSource.getByRole('button', { name: 'Save data source', exact: true }).click()
    await editSource.waitFor({ state: 'hidden' })
    assert.ok((await api('data-sources')).find(item => item.id === source.id)?.hasSecret)
    const sourceRow = page.locator('.content-row').filter({ has: page.getByRole('heading', { name: sourceName + ' edited', exact: true }) })
    const tested = page.waitForResponse(response => response.url().endsWith('/data-sources/' + source.id + '/test'))
    await sourceRow.getByRole('button', { name: 'Test connection', exact: true }).click()
    assert.equal((await tested).status(), 200)
    await page.getByRole('tab', { name: 'Telegram destinations', exact: true }).click()
    await page.getByRole('button', { name: 'Add destination', exact: true }).first().click()
    const destinationDialog = page.getByRole('dialog', { name: 'Add Telegram destination', exact: true })
    const destinationName = 'QA destination ' + randomUUID().slice(0, 8)
    await destinationDialog.getByRole('textbox', { name: /^Name/ }).fill(destinationName)
    await destinationDialog.getByRole('textbox', { name: /^Chat ID/ }).fill('-1001234567890')
    await destinationDialog.getByLabel('Bot token', { exact: false }).fill('1234567890:ThisIsOnlyASyntheticTokenForQATesting')
    await destinationDialog.getByRole('button', { name: 'Save destination', exact: true }).click()
    await destinationDialog.waitFor({ state: 'hidden' })
    const destination = (await api('telegram-destinations')).find(item => item.name === destinationName)
    assert.ok(destination?.hasToken)
    cleanup.push('telegram-destinations/' + destination.id)
    const destinationRow = page.locator('.content-row').filter({ hasText: destinationName })
    await destinationRow.getByRole('button', { name: 'Telegram destination actions', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Edit', exact: true }).click()
    const editDestination = page.getByRole('dialog', { name: 'Edit Telegram destination', exact: true })
    await editDestination.getByRole('textbox', { name: /^Name/ }).fill(destinationName + ' edited')
    await editDestination.getByRole('button', { name: 'Save destination', exact: true }).click()
    await editDestination.waitFor({ state: 'hidden' })
    assert.ok((await api('telegram-destinations')).find(item => item.id === destination.id)?.hasToken)
    const query = 'from(bucket: "bridge-sensors") |> range(start: -1h)'
    await page.goto(baseUrl + '/dashboards')
    await page.getByRole('button', { name: 'New dashboard', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Import JSON', exact: true }).click()
    const importer = page.getByRole('dialog', { name: 'Import dashboard', exact: true })
    const foreignSource = randomUUID()
    const importedDefinition = { name: 'Production bridge dashboard', description: '', range: '1h', refresh: 0,
      panels: [{ id: randomUUID(), title: 'Pier tilt', type: 'stat', span: 6, height: 5, dataSourceId: foreignSource, dataSourceVariable: 'dsMetrics', query, additionalQueries: [] }],
      variables: [
        { name: 'dsMetrics', type: 'datasource', label: 'Source', values: [foreignSource], current: foreignSource },
        { name: 'Bucket', type: 'query', query: 'buckets()', label: '', values: ['old-bucket'], current: 'old-bucket', dataSourceId: foreignSource },
        { name: 'server', type: 'query', query: 'choices ${Bucket}', label: '', values: ['old-host'], current: '$__all', includeAll: true, multi: true, dataSourceId: foreignSource }
      ] }
    await importer.getByRole('textbox', { name: 'Dashboard JSON', exact: true }).fill(JSON.stringify(importedDefinition))
    await importer.getByRole('combobox', { name: 'Default data source', exact: true }).click()
    await page.getByRole('option', { name: sourceName + ' edited', exact: true }).click()
    await importer.getByRole('button', { name: 'Preview import', exact: true }).click()
    await importer.getByRole('combobox', { name: 'Source for variable Bucket', exact: true }).waitFor()
    assert.match(await importer.getByRole('combobox', { name: 'Source for variable Bucket', exact: true }).innerText(), /Variable: Source/)
    await importer.getByRole('button', { name: 'Import dashboard', exact: true }).click()
    await page.waitForURL(url => /^\/dashboards\/[a-f0-9-]+$/.test(url.pathname))
    const importedId = new URL(page.url()).pathname.split('/').pop()
    cleanup.push('dashboards/' + importedId)
    const imported = await api('dashboards/' + importedId)
    assert.equal(imported.panels[0].dataSourceId, source.id)
    assert.equal(imported.variables[0].current, source.id)
    assert.equal(imported.variables[1].dataSourceId, source.id)
    assert.equal(imported.variables[2].dataSourceId, source.id)
    assert.equal(imported.variables[1].dataSourceVariable, 'dsMetrics')
    assert.equal(JSON.stringify(imported).includes(foreignSource), false)
    const invalidSave = await context.request.post(baseUrl + '/api/observe/dashboards', { data: importedDefinition })
    assert.equal(invalidSave.status(), 422)
    const invalidMessage = (await invalidSave.json()).data.message
    assert.match(invalidMessage, /Panel "Pier tilt"/)
    assert.match(invalidMessage, /Variable "Bucket"/)
    await api('dashboards/' + importedId, 'PUT', {
      ...imported,
      panels: imported.panels.map(panel => ({ ...panel, dataSourceId: null })),
      variables: imported.variables.map(variable => variable.type === 'query' ? { ...variable, dataSourceId: null } : variable)
    })
    const referencedSource = await context.request.delete(baseUrl + '/api/observe/data-sources/' + source.id)
    assert.equal(referencedSource.status(), 409, 'A selected source variable must retain a database dependency even without static fallbacks')

    await page.getByText('Pier tilt', { exact: true }).first().waitFor()
    await page.goto(baseUrl + '/alerts?new=1')
    const alertEditor = page.getByRole('dialog', { name: 'New alert rule', exact: true })
    const alertName = 'Production tilt threshold ' + randomUUID().slice(0, 8)
    await alertEditor.getByRole('textbox', { name: /^Rule name/ }).fill(alertName)
    await alertEditor.getByRole('combobox', { name: 'Data source', exact: true }).click()
    await page.getByRole('option', { name: sourceName + ' edited', exact: true }).click()
    await alertEditor.getByRole('tab', { name: 'Code', exact: true }).click()
    await alertEditor.getByRole('textbox', { name: 'Query', exact: true }).fill(query)
    const scheduled = alertEditor.getByRole('switch', { name: 'Enable scheduled evaluation', exact: true })
    if (await scheduled.getAttribute('aria-checked') === 'true') await scheduled.click()
    const previewed = page.waitForResponse(response => response.url().endsWith('/alert-rules/preview'))
    await alertEditor.getByRole('button', { name: 'Preview condition', exact: true }).click()
    assert.equal((await previewed).status(), 200)
    await alertEditor.getByRole('button', { name: 'Save rule', exact: true }).click()
    await alertEditor.waitFor({ state: 'hidden' })
    await page.waitForURL(url => url.pathname === '/alerts' && !url.searchParams.has('new'))
    const rule = (await api('alert-rules')).find(item => item.name === alertName)
    assert.ok(rule)
    assert.equal(rule.enabled, false)
    cleanup.push('alert-rules/' + rule.id)
    await page.reload()
    await page.getByText(alertName, { exact: true }).waitFor()
    const alertRow = page.getByRole('row').filter({ hasText: alertName })
    await alertRow.getByRole('button', { name: 'Alert actions', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Delete', exact: true }).click()
    const deletion = page.getByRole('dialog', { name: 'Remove ' + alertName + '?', exact: true })
    await deletion.getByRole('button', { name: 'Remove', exact: true }).click()
    await deletion.waitFor({ state: 'hidden' })
    assert.equal((await api('alert-rules')).some(item => item.id === rule.id), false)
    assert.deepEqual(errors, [])
    console.log('Live production forms passed: source create/edit/test, destination create/edit, JSON import and paused alert preview/save. No Telegram messages sent.')
  } finally {
    if (context) {
      for (const resource of cleanup.reverse()) await context.request.delete(baseUrl + '/api/observe/' + resource).catch(() => undefined)
    }
    await browser.close()
    await new Promise(resolve => influx.close(resolve))
  }
})
