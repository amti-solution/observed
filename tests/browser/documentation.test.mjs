import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'

test('hidden documentation reads bundled Markdown, follows local links and fits desktop and mobile', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    for (const width of [1440, 390]) {
      const context = await browser.newContext({
        viewport: {
          width,
          height: 900
        }
      })
      await context.route('**/api/observe/**', (route) => {
        const path = new URL(route.request().url()).pathname.replace('/api/observe/', '')

        if (path === 'auth/time-zone') {
          return route.fulfill({ json: { timeZone: 'UTC' } })
        }

        if (path === 'auth/session') {
          return route.fulfill({
            json: {
              user: {
                id: '00000000-0000-4000-8000-000000000001',
                name: 'Reader',
                email: 'reader@example.test',
                role: 'viewer',
                enabled: true,
                hasPassword: true
              },
              canRefresh: false
            }
          })
        }

        if (path === 'notifications') {
          return route.fulfill({
            json: {
              items: [],
              unread: 0,
              cursor: '0'
            }
          })
        }

        if (path === 'notifications/stream') {
          return route.fulfill({
            contentType: 'text/event-stream',
            body: ': keepalive\n\n'
          })
        }

        return route.fulfill({ json: [] })
      })
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: async (text) => {
              window.__documentationCopy = text
            },
            write: async (items) => {
              const blob = await items[0].getType('text/plain')
              window.__documentationCopy = await blob.text()
            }
          }
        })
      })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      page.on('console', (message) => {
        if (
          ['error', 'warning'].includes(message.type())
          && /SyntaxError|does not provide an export/.test(message.text())
        ) {
          errors.push(message.text())
        }
      })
      await page.goto(baseUrl + '/docs')
      await page
        .getByRole('heading', {
          name: 'Documentation',
          exact: true
        })
        .waitFor()
      assert.equal(await page.locator('#observe-navigation a[href^="/docs"]').count(), 0)
      await page.screenshot({ path: `/tmp/observed-documentation-index-${width}.png` })
      const search = page.getByRole('textbox', { name: 'Search documentation' })
      await search.fill('no-document-matches-this')
      await page.getByText('No matching documents', { exact: true }).waitFor()
      await search.fill('first administrator')
      await page.getByRole('link', { name: /Getting started/ }).click()
      await page
        .getByRole('article')
        .getByRole('heading', { name: 'First administrator' })
        .waitFor()
      await page
        .getByRole('article')
        .getByRole('link', {
          name: 'Docker',
          exact: true
        })
        .click()
      await page
        .getByRole('heading', {
          name: 'Running with Docker',
          exact: true
        })
        .waitFor()
      assert.ok(new URL(page.url()).pathname === '/docs/installation/docker')
      await page
        .getByRole('article')
        .getByText('docker build --tag observed:local .', { exact: true })
        .waitFor()
      assert.ok((await page.getByRole('article').getByRole('table').count()) > 0)
      await page
        .getByRole('button', {
          name: 'Copy code to clipboard',
          exact: true
        })
        .first()
        .click()
      await page.waitForFunction(() => typeof window.__documentationCopy === 'string')
      assert.equal(
        (await page.evaluate(() => window.__documentationCopy)).trim(),
        'docker compose --env-file .env.docker up -d --wait'
      )
      await page.screenshot({
        path: `/tmp/observed-documentation-${width}.png`,
        fullPage: true
      })
      const bounds = await page.locator('#workspace-main').evaluate(element => ({
        width: element.clientWidth,
        scroll: element.scrollWidth
      }))
      assert.ok(bounds.scroll <= bounds.width + 1, JSON.stringify(bounds))
      await page.goto(baseUrl + '/docs/architecture/overview')
      await page.getByRole('article').locator('svg').first().waitFor()
      await page.reload()
      await page.getByRole('article').locator('svg').first().waitFor()
      await page.goto(baseUrl + '/docs/examples/query')
      await page
        .getByRole('heading', {
          name: 'query.json',
          exact: true
        })
        .waitFor()
      await page.getByRole('article').locator('pre code').waitFor()
      JSON.parse(await page.getByRole('article').locator('pre code').innerText())
      await page.goto(baseUrl + '/docs/not-a-document')
      await page
        .getByRole('heading', {
          name: 'Page not found',
          exact: true
        })
        .waitFor()
      assert.deepEqual(errors, [])
      await context.close()
    }

    const context = await browser.newContext()
    await context.route('**/api/observe/**', route =>
      route.fulfill({
        json: route.request().url().includes('time-zone')
          ? { timeZone: 'UTC' }
          : {
              user: null,
              canRefresh: false,
              setupRequired: false,
              providers: []
            }
      })
    )
    const page = await context.newPage()
    await page.goto(baseUrl + '/docs')
    await page.waitForURL(
      url => url.pathname === '/sign-in' && url.searchParams.get('next') === '/docs'
    )
    await context.close()
  } finally {
    await browser.close()
  }
})
