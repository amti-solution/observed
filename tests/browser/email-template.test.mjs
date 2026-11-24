import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'

const examples = JSON.parse(execFileSync('bun', ['--tsconfig-override', '.nuxt/tsconfig.server.json', '-e', String.raw`
  import { formatAlertNotification } from './server/features/alerts/application/format-alert-notification';
  const rule = { name: 'Sensor tilt above threshold', summary: 'Check the latest readings and sensor connection.\nReview the alert history before taking action.', severity: 'warning', operator: 'gt', threshold: 0.5 };
  const time = '2026-11-24T03:30:00.000Z';
  const build = (input, state, value, example = false, source = 'Bridge sensors') => formatAlertNotification(input, { state, value, time }, source, { example });
  console.log(JSON.stringify({
    firing: build(rule, 'firing', 0.75), recovered: build(rule, 'normal', 0.25), example: build(rule, 'firing', 0.75, true),
    minimal: build({ name: 'Displacement', operator: 'lte', threshold: 0.000001 }, 'normal', null),
    long: build({ ...rule, name: 'Sensor'.repeat(24), summary: 'Measurement'.repeat(80), threshold: 100000000000000 }, 'firing', 100000000000001, false, 'Source'.repeat(24))
  }));
`], { encoding: 'utf8' }))

test('alert email layouts stay consistent, readable and self-contained on desktop and mobile', { timeout: 60000 }, async () => {
  const browser = await chromium.launch(launchOptions)
  try {
    const context = await browser.newContext({ offline: true })
    const page = await context.newPage()
    const errors = [], requests = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('request', request => requests.push(request.url()))
    for (const width of [640, 360, 320]) {
      await page.setViewportSize({ width, height: 1000 })
      const geometry = {}
      for (const [name, example] of Object.entries(examples)) {
        await page.setContent(example.html)
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, name + ' horizontal overflow')
        assert.equal(await page.locator('script, img, link, iframe').count(), 0)
        assert.equal(await page.getByRole('heading', { level: 1 }).count(), 1)
        const frame = await page.locator('[data-email-section="frame"]').boundingBox()
        assert.ok(frame.x >= 0 && frame.x + frame.width <= width)
        const values = page.locator('[data-email-section="metrics"] td')
        const left = await values.nth(0).boundingBox(), right = await values.nth(1).boundingBox()
        assert.equal(left.y, right.y)
        assert.ok(Math.abs(left.width - right.width) < 1)
        assert.ok(left.x < right.x)
        if (name === 'firing' || name === 'recovered') {
          geometry[name] = { x: frame.x, width: frame.width, heading: await page.getByRole('heading', { level: 1 }).evaluate(element => ({ fontSize: getComputedStyle(element).fontSize, fontWeight: getComputedStyle(element).fontWeight })), metricHeight: left.height }
          await page.locator('[data-email-section="frame"]').screenshot({ path: `/tmp/observed-email-${name}-${width}.png` })
        }
        if (name === 'example') await page.getByText('Example notification. Synthetic data; no action required.', { exact: true }).waitFor()
        if (name === 'minimal') assert.equal(await page.locator('[data-email-section="summary"]').count(), 0)
        if (name === 'long') {
          const metadata = page.getByRole('table', { name: 'Alert details', exact: true })
          assert.equal(await metadata.evaluate(element => element.scrollWidth <= element.clientWidth + 1), true)
        }
      }
      assert.deepEqual(geometry.firing, geometry.recovered, 'Status must not change the layout or typography')
    }
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  } finally { await browser.close() }
})
