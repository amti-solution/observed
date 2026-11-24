import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

async function fixture(browser, definition) {
  let saved = structuredClone(definition)
  const context = await browser.newContext({ viewport: { width: 1600, height: 1100 } })
  const issues = []
  await context.route('**/api/observe/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/observe/', '')
    if (path === 'auth/session') return route.fulfill({ json: { user: { id: randomUUID(), name: 'Editor', email: 'editor@example.test', role: 'admin', enabled: true }, canRefresh: false } })
    if (path === 'data-sources') return route.fulfill({ json: [state.source] })
    if (path === 'dashboards') return route.fulfill({ json: [saved] })
    if (path === 'dashboards/' + saved.id) {
      if (route.request().method() === 'PUT') saved = { ...saved, ...route.request().postDataJSON(), revision: saved.revision + 1 }
      return route.fulfill({ json: saved })
    }
    if (path === 'queries') return route.fulfill({ json: { columns: ['_time', 'value', 'device'], rows: [40, 70, 90].map((value, index) => ({ _time: new Date(Date.now() - (2 - index) * 60000).toISOString(), value, device: 'A' })), duration: 1, truncated: false } })
    if (path === 'variables/resolve') return route.fulfill({ json: { variables: [], values: {}, selections: {}, errors: {} } })
    if (path === 'notifications/stream') return route.fulfill({ contentType: 'text/event-stream', body: 'event: notifications\ndata: {"items":[],"events":[],"unread":0,"cursor":"0"}\n\n' })
    if (path === 'notifications') return route.fulfill({ json: { items: [], events: [], unread: 0, cursor: '0' } })
    return route.fulfill({ json: [] })
  })
  const page = await context.newPage()
  page.on('pageerror', (error) => {
    issues.push(error.message)
    console.log('Browser error:', error.message)
  })
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) issues.push(message.text())
  })
  await page.goto(baseUrl + '/dashboards/' + saved.id)
  await page.getByRole('button', { name: 'Edit dashboard', exact: true }).click()
  return { page, issues, saved: () => saved }
}

async function choose(page, field, choice) {
  await field.click()
  await page.getByRole('option', { name: choice, exact: true }).click()
}
async function openEditor(page) {
  await page.getByRole('button', { name: 'Panel actions', exact: true }).first().click()
  await page.getByRole('menuitem', { name: 'Edit', exact: true }).click()
  const editor = page.getByRole('dialog', { name: 'Edit panel', exact: true })
  await editor.waitFor()
  return editor
}

test('panel editor applies threshold values, metric and table appearance, field overrides and persisted options', { timeout: 120000 }, async () => {
  const browser = await chromium.launch(launchOptions)
  try {
    const dashboard = structuredClone(state.dashboard)
    dashboard.panels[0].type = 'stat'
    dashboard.panels[0].options.color = '#00ff00'
    const view = await fixture(browser, dashboard)
    const { page } = view
    let editor = await openEditor(page)
    await editor.getByRole('button', { name: 'Add threshold', exact: true }).click()
    await editor.getByRole('spinbutton', { name: 'Threshold 1 value', exact: true }).fill('60')
    await editor.getByRole('button', { name: 'Add threshold', exact: true }).click()
    await editor.getByRole('spinbutton', { name: 'Threshold 2 value', exact: true }).fill('80')
    await choose(page, editor.getByRole('combobox', { name: 'Color display', exact: true }), 'Background')
    await choose(page, editor.getByRole('combobox', { name: 'Sparkline', exact: true }), 'Area')
    await choose(page, editor.getByRole('combobox', { name: 'Text mode', exact: true }), 'Value and name')
    await editor.getByRole('spinbutton', { name: 'Width', exact: true }).fill('10')
    await editor.getByRole('spinbutton', { name: 'Min', exact: true }).fill('100')
    await editor.getByRole('spinbutton', { name: 'Max', exact: true }).fill('50')
    await editor.getByRole('button', { name: 'Apply panel', exact: true }).click()
    await page.getByText('Maximum must be greater than minimum.', { exact: true }).waitFor()
    assert.equal(await editor.isVisible(), true)
    await editor.getByRole('spinbutton', { name: 'Min', exact: true }).fill('0')
    await editor.getByRole('spinbutton', { name: 'Max', exact: true }).fill('100')
    await editor.getByRole('button', { name: 'Apply panel', exact: true }).click()
    await editor.waitFor({ state: 'hidden' })
    await page.getByRole('button', { name: 'Save dashboard', exact: true }).click()
    await page.getByRole('button', { name: 'Edit dashboard', exact: true }).waitFor()
    let options = view.saved().panels[0].options
    assert.deepEqual(options.thresholds.map(item => item.value), [60, 80])
    assert.equal(options.statColorMode, 'background')
    assert.equal(options.statGraphMode, 'area')
    assert.equal(view.saved().panels[0].span, 10)
    await page.reload()
    await page.getByRole('button', { name: 'Edit dashboard', exact: true }).click()
    editor = await openEditor(page)
    assert.equal(await editor.getByRole('spinbutton', { name: 'Threshold 1 value', exact: true }).inputValue(), '60')
    await choose(page, editor.getByRole('combobox', { name: 'Select visualization', exact: true }), 'Table')
    await choose(page, editor.getByRole('combobox', { name: 'Cell display', exact: true }), 'Colored background')
    await editor.getByRole('tab', { name: 'Field settings', exact: true }).click()
    await choose(page, editor.getByRole('button', { name: 'Field to customize', exact: true }), 'value')
    await editor.getByRole('textbox', { name: 'Rename column', exact: true }).fill('Reading')
    await editor.getByRole('spinbutton', { name: 'Field decimals', exact: true }).fill('1')
    await editor.getByRole('spinbutton', { name: 'Column width', exact: true }).fill('180')
    await choose(page, editor.getByRole('combobox', { name: 'Column alignment', exact: true }), 'right')
    await editor.getByRole('button', { name: 'Move field up value', exact: true }).click()
    for (const width of [1600, 390]) {
      await page.setViewportSize({ width, height: 1000 })
      await page.waitForTimeout(150)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await page.screenshot({ path: `/tmp/observed-panel-options-${width}.png`, fullPage: true })
    }
    await editor.getByRole('button', { name: 'Apply panel', exact: true }).click()
    await editor.waitFor({ state: 'hidden' })
    await page.getByRole('button', { name: 'Save dashboard', exact: true }).click()
    await page.getByRole('button', { name: 'Edit dashboard', exact: true }).waitFor()
    options = view.saved().panels[0].options
    assert.equal(options.tableCellMode, 'color-background')
    assert.equal(options.renameFields.value, 'Reading')
    assert.equal(options.fieldOptions.value.width, 180)
    assert.equal(options.fieldOptions.value.decimals, 1)
    assert.equal(options.fieldOptions.value.align, 'right')
    assert.equal(options.fieldOrder[0], 'value')
    assert.deepEqual(view.issues, [])
  } finally { await browser.close() }
})

test('half-width rows render beside each other, keep desktop geometry on mobile and persist their width', { timeout: 90000 }, async () => {
  const browser = await chromium.launch(launchOptions)
  try {
    const first = randomUUID(), second = randomUUID()
    const dashboard = { ...structuredClone(state.dashboard), sections: [{ id: first, title: 'First group', y: 0 }, { id: second, title: 'Second group', y: 9 }], panels: [
      { ...structuredClone(state.dashboard.panels[0]), sectionId: first, y: 1, x: 0 },
      { ...structuredClone(state.dashboard.panels[0]), id: randomUUID(), title: 'Other metric', sectionId: second, y: 10, x: 0 }
    ] }
    const view = await fixture(browser, dashboard), { page } = view
    const row = id => page.locator(`[data-section-id="${id}"]`)
    for (const name of ['First group', 'Second group']) {
      await page.getByRole('button', { name: 'Row actions ' + name, exact: true }).click()
      await page.getByRole('menuitem', { name: 'Edit row', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: 'Edit row', exact: true })
      await choose(page, dialog.getByRole('combobox', { name: 'Row width', exact: true }), 'Half width')
      await dialog.getByRole('button', { name: 'Save row', exact: true }).click()
      await dialog.waitFor({ state: 'hidden' })
    }
    await page.waitForTimeout(300)
    const left = await row(first).boundingBox(), right = await row(second).boundingBox()
    assert.ok(Math.abs(left.y - right.y) < 2)
    assert.ok(right.x >= left.x + left.width)
    assert.equal(await row(first).locator('.grid-stack').getAttribute('data-editing'), 'true', 'Half-width desktop grids must retain drag/resize')
    await page.getByRole('button', { name: 'Save dashboard', exact: true }).click()
    await page.getByRole('button', { name: 'Edit dashboard', exact: true }).waitFor()
    assert.deepEqual(view.saved().sections.map(section => section.width), ['half', 'half'])
    const geometry = structuredClone(view.saved().panels)
    await page.reload()
    await page.getByRole('button', { name: 'Edit dashboard', exact: true }).click()
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(300)
    const top = await row(first).boundingBox(), bottom = await row(second).boundingBox()
    assert.ok(bottom.y >= top.y + top.height)
    assert.equal(await page.getByText('Unsaved', { exact: true }).count(), 0)
    assert.deepEqual(view.saved().panels, geometry)
    await page.screenshot({ path: '/tmp/observed-row-width-mobile.png', fullPage: true })
    await page.setViewportSize({ width: 1600, height: 1100 })
    await page.waitForTimeout(300)
    await page.getByRole('button', { name: 'Collapse row First group', exact: true }).click()
    await row(first).locator('.panel-surface').waitFor({ state: 'hidden' })
    assert.equal(await row(second).locator('.panel-surface').isVisible(), true)
    await page.getByRole('button', { name: 'Expand row First group', exact: true }).click()
    await row(first).locator('.chart-plot svg').waitFor()
    await page.waitForTimeout(350)
    await page.screenshot({ path: '/tmp/observed-row-width-desktop.png', fullPage: true })
    assert.deepEqual(view.issues, [])
  } finally { await browser.close() }
})

test('chart appearance controls and query names persist and discard does not change saved configuration', { timeout: 90000 }, async () => {
  const browser = await chromium.launch(launchOptions)
  try {
    const view = await fixture(browser, state.dashboard), { page } = view
    const editor = await openEditor(page)
    await editor.getByRole('textbox', { name: 'Query A display name', exact: true }).fill('Temperature $tag_device')
    await editor.getByRole('button', { name: 'Add query', exact: true }).click()
    await editor.getByRole('button', { name: 'Add query', exact: true }).click()
    await editor.getByRole('textbox', { name: 'Query C display name', exact: true }).fill('Secondary reading')
    await editor.getByRole('button', { name: 'Remove query B', exact: true }).click()
    assert.equal(await editor.getByRole('textbox', { name: 'Query B display name', exact: true }).inputValue(), 'Secondary reading')
    await editor.getByRole('button', { name: 'Remove query B', exact: true }).click()
    await choose(page, editor.getByRole('combobox', { name: 'Select visualization', exact: true }), 'Area chart')
    await choose(page, editor.getByRole('combobox', { name: 'Color mode', exact: true }), 'Palette')
    await editor.getByRole('button', { name: 'Customize palette', exact: true }).click()
    await editor.getByRole('button', { name: 'Add palette color', exact: true }).click()
    await choose(page, editor.getByRole('combobox', { name: 'Legend placement', exact: true }), 'right')
    await editor.getByRole('spinbutton', { name: 'Legend width', exact: true }).fill('200')
    await choose(page, editor.getByRole('combobox', { name: 'Legend display', exact: true }), 'table')
    await choose(page, editor.getByRole('combobox', { name: 'Tooltip mode', exact: true }), 'All series')
    await choose(page, editor.getByRole('combobox', { name: 'Line interpolation', exact: true }), 'Step after')
    await choose(page, editor.getByRole('combobox', { name: 'Stacking', exact: true }), 'Normal')
    await editor.getByRole('spinbutton', { name: 'Fill opacity', exact: true }).fill('30')
    await editor.getByRole('textbox', { name: 'Left axis label', exact: true }).fill('Temperature')
    await choose(page, editor.getByRole('combobox', { name: 'Unit', exact: true }), 'Custom unit')
    await editor.getByRole('textbox', { name: 'Custom unit format', exact: true }).fill('suffix:°C')
    await editor.getByRole('button', { name: 'Apply panel', exact: true }).click()
    await editor.waitFor({ state: 'hidden' })
    await page.getByRole('button', { name: 'Save dashboard', exact: true }).click()
    await page.getByRole('button', { name: 'Edit dashboard', exact: true }).waitFor()
    const options = view.saved().panels[0].options
    assert.equal(options.queryAliases['0'], 'Temperature $tag_device')
    assert.equal(options.lineInterpolation, 'stepAfter')
    assert.equal(options.palette.length, 9)
    assert.equal(options.legendPlacement, 'right')
    assert.equal(options.legendWidth, 200)
    assert.equal(options.legendMode, 'table')
    assert.equal(options.tooltipMode, 'multi')
    assert.equal(options.fill, 30)
    assert.equal(options.stacking, 'normal')
    assert.equal(options.unit, 'suffix:°C')
    await page.getByRole('button', { name: 'Edit dashboard', exact: true }).click()
    const discarded = await openEditor(page)
    await discarded.getByRole('textbox', { name: 'Panel title', exact: true }).fill('Discarded title')
    await discarded.getByRole('button', { name: 'Discard', exact: true }).click()
    await discarded.waitFor({ state: 'hidden' })
    assert.equal(view.saved().panels[0].title, state.dashboard.panels[0].title)
    assert.equal(await page.getByText('Unsaved', { exact: true }).count(), 0)
    assert.deepEqual(view.issues, [])
  } finally { await browser.close() }
})
