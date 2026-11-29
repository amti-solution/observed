import { spawn, spawnSync } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import {
  closeSync, mkdtempSync, openSync, readFileSync, readdirSync, rmSync
} from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'

const root = fileURLToPath(new URL('../../', import.meta.url))
const directory = mkdtempSync(path.join(tmpdir(), 'observed-production-'))
const container = 'observed-production-' + randomUUID().slice(0, 8)
const secret = randomBytes(32).toString('base64')
const password = randomBytes(24).toString('hex')
const loggingOnly = process.argv.includes('--logging-only')
const environment = Object.fromEntries(
  Object.entries(process.env).filter(
    ([key]) =>
      !/^(OBSERVE_|NITRO_|MFA_TEST_|LOGGING_TEST_|DOCKER_TEST_|PERMISSION_TEST_|NOTIFICATION_TEST_)/.test(
        key
      )
      && ![
        'DATABASE_URL',
        'PORT',
        'HOST',
        'NODE_ENV',
        'BROWSER_BASE_URL',
        'TEST_DATABASE_URL'
      ].includes(key)
  )
)
let server
let containerCreated = false
let testProcess
let interrupted = false

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    interrupted = true
    server?.kill('SIGTERM')
    testProcess?.kill('SIGTERM')
  })
}

function run(command, args, capture = false) {
  if (interrupted) {
    throw new Error('Production audit interrupted')
  }

  const result = spawnSync(command, args, {
    cwd: root,
    env: environment,
    stdio: capture ? 'pipe' : 'inherit',
    encoding: 'utf8'
  })

  if (result.error || result.status !== 0) {
    throw new Error(
      command
      + ' failed'
      + (result.error ? ': ' + result.error.message : ' with exit code ' + result.status)
    )
  }

  return result.stdout?.trim()
}

async function freePort() {
  const listener = createServer()
  await new Promise((resolve, reject) => {
    listener.once('error', reject)
    listener.listen(0, '127.0.0.1', resolve)
  })
  const port = listener.address().port
  await new Promise(resolve => listener.close(resolve))

  return port
}

async function stopServer() {
  const current = server

  if (!current?.pid || current.exitCode !== null || current.signalCode !== null) {
    return
  }

  await new Promise((resolve) => {
    const timer = setTimeout(() => current.kill('SIGKILL'), 5000)
    timer.unref()
    current.once('close', () => {
      clearTimeout(timer)
      resolve()
    })
    current.kill('SIGTERM')
  })

  if (server === current) {
    server = undefined
  }
}

async function browserPhase(name, database, specs, extraEnvironment = [], logging) {
  if (interrupted) {
    throw new Error('Production audit interrupted')
  }

  const port = await freePort()
  const databaseUrl = `postgresql://postgres:${password}@127.0.0.1:${databasePort}/${database}`
  const baseUrl = 'http://127.0.0.1:' + port
  const testEnvironment = {
    ...environment,
    ...(logging === undefined
      ? {}
      : {
          LOGGING_TEST_ENABLED: String(logging),
          LOGGING_TEST_DIRECTORY: path.join(directory, name, 'records'),
          OBSERVE_LOG_DIR: path.join(directory, name, 'records'),
          ...(logging ? { OBSERVE_LOG_ENABLED: 'true' } : {})
        }),
    DATABASE_URL: databaseUrl,
    OBSERVE_SECRET_KEY: secret,
    OBSERVE_GOOGLE_ENABLED: 'false',
    OBSERVE_MICROSOFT_ENABLED: 'false',
    NODE_ENV: 'production',
    HOST: '127.0.0.1',
    PORT: String(port),
    BROWSER_BASE_URL: baseUrl,
    ...Object.fromEntries(extraEnvironment.map(key => [key, databaseUrl]))
  }
  const logPath = path.join(directory, name + '.log')
  const log = openSync(logPath, 'w')

  try {
    server = spawn('bun', [path.join(root, '.output/server/index.mjs')], {
      cwd: directory,
      env: testEnvironment,
      stdio: ['ignore', log, log]
    })
    let startupError
    server.once('error', (error) => {
      startupError = error
    })
    let ready = false

    for (let attempt = 0; attempt < 120; attempt++) {
      if (startupError || server.exitCode !== null || server.signalCode !== null) {
        throw new Error('Production server stopped before readiness')
      }

      try {
        const response = await fetch(baseUrl + '/api/health', { signal: AbortSignal.timeout(1000) })

        if (response.ok) {
          ready = true
          break
        }
      } catch {
        /* Wait for the database migrations and listener. */
      }

      await delay(250)
    }

    if (!ready) {
      throw new Error('Production readiness timed out')
    }

    const icons = await fetch(baseUrl + '/api/_nuxt_icon/lucide.json?icons=bell,house,trash-2', {
      signal: AbortSignal.timeout(5000)
    })
    const collection = await icons.json()

    if (
      !icons.ok
      || !['bell', 'house', 'trash-2'].every(
        name =>
          collection.icons?.[name]?.body
          || collection.icons?.[collection.aliases?.[name]?.parent]?.body
      )
    ) {
      throw new Error('Bundled production icons are unavailable')
    }

    console.log('\nProduction audit: ' + name)
    const result = await new Promise((resolve, reject) => {
      testProcess = spawn('node', ['--test', '--test-concurrency=1', ...specs], {
        cwd: root,
        env: testEnvironment,
        stdio: 'inherit'
      })
      testProcess.once('error', reject)
      testProcess.once('exit', resolve)
    })

    if (result !== 0) {
      throw new Error(name + ' failed with exit code ' + result)
    }
  } catch (error) {
    console.error(readFileSync(logPath, 'utf8').slice(-4000))

    throw error
  } finally {
    await stopServer()
    closeSync(log)
  }

  if (logging) {
    const logs = path.join(directory, name, 'records')
    const text = readdirSync(logs)
      .filter(file => file.endsWith('.log'))
      .map(file => readFileSync(path.join(logs, file), 'utf8'))
      .join('')

    if (!text.includes('application.stopped')) {
      throw new Error('Graceful shutdown log was not flushed')
    }

    console.log('Graceful shutdown logging verified.')
  }
}

let databasePort

try {
  run('docker', ['info'], true)
  run('bun', ['run', 'build'])
  run(
    'docker',
    [
      'run',
      '--detach',
      '--rm',
      '--name',
      container,
      '-e',
      'POSTGRES_PASSWORD=' + password,
      '-e',
      'POSTGRES_DB=observed_fixtures_test',
      '-p',
      '127.0.0.1::5432',
      'postgres:18-alpine'
    ],
    true
  )
  containerCreated = true
  let databaseReady = false

  for (let attempt = 0; attempt < 120; attempt++) {
    if (interrupted) {
      throw new Error('Production audit interrupted')
    }

    const probe = spawnSync(
      'docker',
      ['exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres'],
      { stdio: 'ignore' }
    )

    if (probe.status === 0) {
      databaseReady = true
      break
    }

    await delay(250)
  }

  if (!databaseReady) {
    throw new Error('Test PostgreSQL readiness timed out')
  }

  databasePort = run('docker', ['port', container, '5432'], true).split(':').at(-1)
  run(
    'docker',
    ['exec', container, 'createdb', '-U', 'postgres', 'observed_integration_test'],
    true
  )

  if (!loggingOnly) {
    console.log('\nProduction audit: PostgreSQL integration')

    for (const spec of readdirSync(path.join(root, 'tests/integration'))
      .filter(file => file.endsWith('.test.ts'))
      .sort()) {
      await new Promise((resolve, reject) => {
        testProcess = spawn(
          'bun',
          [
            'test',
            '--timeout',
            '30000',
            '--tsconfig-override',
            '.nuxt/tsconfig.server.json',
            'tests/integration/' + spec
          ],
          {
            cwd: root,
            env: {
              ...environment,
              TEST_DATABASE_URL: `postgresql://postgres:${password}@127.0.0.1:${databasePort}/observed_integration_test`
            },
            stdio: 'inherit'
          }
        )
        testProcess.once('error', reject)
        testProcess.once('close', code =>
          code === 0 ? resolve() : reject(new Error('Integration audit failed: ' + spec))
        )
      })
      testProcess = undefined
    }

    const liveSpecs = [
      'mfa.test.mjs',
      'permissions.test.mjs',
      'alert-notifications.test.mjs',
      'production-forms.test.mjs',
      'file-logging.test.mjs'
    ]
    const fixtures = readdirSync(path.join(root, 'tests/browser'))
      .filter(file => file.endsWith('.test.mjs') && !liveSpecs.includes(file))
      .sort()
      .map(file => 'tests/browser/' + file)
    await browserPhase('browser-fixtures', 'observed_fixtures_test', fixtures, [])

    for (const [spec, variable, database] of [
      ['mfa.test.mjs', 'MFA_TEST_DATABASE_URL', 'observed_mfa_test'],
      ['permissions.test.mjs', 'PERMISSION_TEST_DATABASE_URL', 'observed_permissions_test'],
      [
        'alert-notifications.test.mjs',
        'NOTIFICATION_TEST_DATABASE_URL',
        'observed_notifications_test'
      ]
    ]) {
      run('docker', ['exec', container, 'createdb', '-U', 'postgres', database], true)
      await browserPhase(
        spec.replace('.test.mjs', ''),
        database,
        [
          'tests/browser/' + spec,
          ...(spec === 'permissions.test.mjs' ? ['tests/browser/production-forms.test.mjs'] : [])
        ],
        [variable]
      )
    }
  }

  for (const enabled of [false, true]) {
    const name = 'file-logging-' + (enabled ? 'enabled' : 'disabled')
    const database = 'observed_logging_' + (enabled ? 'enabled' : 'disabled') + '_test'
    run('docker', ['exec', container, 'createdb', '-U', 'postgres', database], true)
    await browserPhase(name, database, ['tests/browser/file-logging.test.mjs'], [], enabled)
  }

  console.log('\nProduction browser and live API audits passed.')
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await stopServer()

  if (containerCreated) {
    spawnSync('docker', ['rm', '--force', container], { stdio: 'ignore' })
  }

  rmSync(directory, {
    recursive: true,
    force: true
  })
}
