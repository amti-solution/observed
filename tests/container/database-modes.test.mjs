import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes, randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

const environment = Object.fromEntries(
  Object.entries(process.env).filter(
    ([key]) =>
      !/^(OBSERVE_|POSTGRES_|COMPOSE_)/.test(key)
      && !['DATABASE_URL', 'DATABASE_URL_FILE', 'BUN_VERSION'].includes(key)
  )
)

function command(program, args, options = {}) {
  return execFileSync(program, args, {
    env: environment,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    ...options
  }).trim()
}

function docker(...args) {
  return command('docker', args)
}

function compose(settings, project, files, ...args) {
  return docker(
    'compose',
    '--env-file',
    settings,
    '--project-name',
    project,
    ...files.flatMap(file => ['-f', file]),
    ...args
  )
}

function writeSettings(file, values) {
  writeFileSync(
    file,
    Object.entries(values)
      .map(([key, value]) => `${key}=${value}`)
      .join('\n') + '\n',
    { mode: 0o600 }
  )
}

async function healthy(url) {
  for (let attempt = 0; attempt < 90; attempt++) {
    try {
      const response = await fetch(url + '/api/health', { signal: AbortSignal.timeout(1000) })

      if (response.ok) {
        return
      }
    } catch {
      /* Only wait on this test's isolated containers. */
    }

    await delay(500)
  }

  throw new Error('Test application did not become healthy')
}

function composeUrl(settings, project, files) {
  return 'http://' + compose(settings, project, files, 'port', 'app', '3000')
}

test(
  'one Docker image supports bundled PostgreSQL, external PostgreSQL and docker run environment',
  { timeout: 240000 },
  async (suite) => {
    docker('info', '--format', '{{.ServerVersion}}')
    const directory = mkdtempSync(join(tmpdir(), 'observed-database-modes-'))
    const suffix = randomUUID().slice(0, 8)
    const internalProject = 'observed-internal-test-' + suffix
    const externalProject = 'observed-external-test-' + suffix
    const rawContainer = 'observed-run-test-' + suffix
    const image = process.env.DOCKER_TEST_IMAGE || 'observed-database-test:' + suffix
    const internalFile = join(directory, 'internal.env')
    const externalFile = join(directory, 'external.env')
    const runFile = join(directory, 'run.env')
    const externalOverride = join(directory, 'external.yaml')
    const bundleArchive = join(directory, 'client.tar.gz')
    command('node', [
      'tooling/release/docker-bundle.mjs',
      'example/observed:1.0.0-test',
      bundleArchive
    ])
    command('tar', ['-xzf', bundleArchive, '-C', directory])
    const installation = join(directory, 'observed')
    const internalFiles = [join(installation, 'compose.yaml')]
    const externalFiles = [join(installation, 'compose.yaml'), externalOverride]
    const password = randomBytes(24).toString('hex')
    const secret = randomBytes(32).toString('base64')
    let internalStarted = false
    let externalStarted = false
    let rawStarted = false
    const internalSettings = {
      OBSERVE_IMAGE: image,
      COMPOSE_PROFILES: 'postgres',
      POSTGRES_DB: 'observed_internal_test',
      POSTGRES_USER: 'observed',
      POSTGRES_PASSWORD: password,
      POSTGRES_ADMIN_PASSWORD: randomBytes(24).toString('hex'),
      OBSERVE_SECRET_KEY: secret,
      OBSERVE_HTTP_PORT: '0',
      OBSERVE_TIMEZONE: 'Asia/Jakarta',
      OBSERVE_QUERY_MAX_ROWS: '60000',
      OBSERVE_QUERY_MAX_RESPONSE_MB: '40',
      OBSERVE_QUERY_TIMEOUT_SECONDS: '45'
    }
    writeSettings(internalFile, internalSettings)
    writeSettings(externalFile, {
      OBSERVE_IMAGE: image,
      DATABASE_URL: `postgresql://observed:${password}@database:5432/observed_external_test`,
      OBSERVE_SECRET_KEY: secret,
      OBSERVE_HTTP_PORT: '0',
      OBSERVE_TIMEZONE: 'Asia/Makassar'
    })
    writeSettings(runFile, {
      POSTGRES_HOST: 'database',
      POSTGRES_DB: 'observed_run_test',
      POSTGRES_USER: 'observed',
      POSTGRES_PASSWORD: password,
      OBSERVE_SECRET_KEY: secret,
      OBSERVE_TIMEZONE: 'Asia/Jakarta'
    })
    writeFileSync(
      externalOverride,
      `networks:\n  default:\n    external: true\n    name: ${internalProject}_default\n`
    )

    try {
      await suite.test(
        'one Compose file selects only the intended services and environment',
        () => {
          const external = JSON.parse(
            compose(
              externalFile,
              externalProject,
              [join(installation, 'compose.yaml')],
              'config',
              '--format',
              'json'
            )
          )
          assert.deepEqual(Object.keys(external.services), ['app'])
          assert.equal(external.services.app.build, undefined)
          assert.equal(external.services.app.depends_on.database.required, false)
          assert.equal(external.services.app.environment.OBSERVE_TIMEZONE, 'Asia/Makassar')
          assert.ok(
            external.services.app.environment.DATABASE_URL.endsWith('/observed_external_test')
          )
          const internal = JSON.parse(
            compose(
              internalFile,
              internalProject,
              internalFiles,
              '--profile',
              'postgres',
              'config',
              '--format',
              'json'
            )
          )
          assert.deepEqual(Object.keys(internal.services).sort(), ['app', 'database'])
          assert.equal(internal.services.app.environment.DATABASE_URL, '')
          assert.equal(internal.services.app.environment.POSTGRES_HOST, 'database')
          assert.equal(internal.services.app.depends_on.database.condition, 'service_healthy')
          assert.match(
            internal.services.database.healthcheck.test.join(' '),
            /pg_isready -h 127\.0\.0\.1/
          )
          assert.equal(internal.services.app.environment.OBSERVE_QUERY_MAX_ROWS, '60000')
          assert.equal(internal.services.app.environment.OBSERVE_QUERY_MAX_RESPONSE_MB, '40')
          assert.equal(internal.services.app.environment.OBSERVE_QUERY_TIMEOUT_SECONDS, '45')
          assert.equal(internal.services.app.build, undefined)
          assert.ok(internal.configs.database_init.content.includes('NOSUPERUSER'))
          assert.equal(internal.services.database.volumes.length, 1)
          assert.equal(
            internal.services.database.configs[0].target,
            '/docker-entrypoint-initdb.d/observed.sh'
          )
        }
      )

      if (!process.env.DOCKER_TEST_IMAGE) {
        docker('build', '--tag', image, '.')
      }

      await suite.test(
        'final application image contains no source maps or inline source map directives',
        () => {
          const result = docker(
            'run',
            '--rm',
            '--entrypoint',
            'bun',
            '--mount',
            'type=bind,source='
            + join(process.cwd(), 'tooling/release/verify-output.mjs')
            + ',target=/tmp/verify-output.mjs,readonly',
            image,
            '/tmp/verify-output.mjs',
            '/app/.output'
          )
          assert.match(result, /no source map files or directives/)
          const labels = JSON.parse(
            docker('image', 'inspect', '--format', '{{json .Config.Labels}}', image)
          )
          assert.equal(labels['org.opencontainers.image.licenses'], 'MIT')
          assert.equal(labels['org.opencontainers.image.vendor'], 'AMTI')
          const documentation = docker(
            'run',
            '--rm',
            '--entrypoint',
            'bun',
            image,
            '-e',
            `
            const { readdirSync, readFileSync, existsSync } = require('node:fs');
            const root = '/app/.output/public/_nuxt';
            const bundled = readdirSync(root, { recursive: true }).filter(file => file.endsWith('.js'))
              .some(file => readFileSync(root + '/' + file, 'utf8').includes('# Observed documentation'));
            const license = readdirSync(root, { recursive: true }).filter(file => file.endsWith('.js'))
              .some(file => {
                const code = readFileSync(root + '/' + file, 'utf8');
                return code.includes('/*! html-to-image') && code.includes('Copyright (c) 2017-2025 W.Y.')
                  && code.includes('Permission is hereby granted, free of charge')
                  && code.includes('SOFTWARE.') && code.includes('THE SOFTWARE IS PROVIDED');
              });
            if (!bundled || !license || existsSync('/app/docs') || existsSync('/app/NOTICE')) process.exit(1);
            console.log('Documentation is bundled without source directories');
          `
          )
          assert.match(documentation, /Documentation is bundled/)

          assert.match(
            docker('run', '--rm', '--entrypoint', 'cat', image, '/app/LICENSE'),
            /MIT License[\s\S]*Copyright \(c\) 2026 AMTI/
          )
          assert.doesNotMatch(
            docker('run', '--rm', '--entrypoint', 'cat', image, '/app/LICENSE'),
            /Third-party component/
          )
        }
      )
      await suite.test(
        'container PostgreSQL initializes and the app becomes healthy with configured timezone',
        async () => {
          internalStarted = true
          compose(
            internalFile,
            internalProject,
            internalFiles,
            'up',
            '--detach',
            '--wait',
            '--wait-timeout',
            '90'
          )
          const url = composeUrl(internalFile, internalProject, internalFiles)
          await healthy(url)
          assert.deepEqual(await (await fetch(url + '/api/observe/auth/time-zone')).json(), {
            timeZone: 'Asia/Jakarta'
          })
          const privilege = compose(
            internalFile,
            internalProject,
            internalFiles,
            'exec',
            '-T',
            'database',
            'psql',
            '-U',
            'postgres',
            '-d',
            'observed_internal_test',
            '-Atc',
            'SELECT rolsuper FROM pg_roles WHERE rolname=\'observed\''
          )
          assert.equal(privilege, 'f')

          for (const name of ['observed_external_test', 'observed_run_test']) {
            compose(
              internalFile,
              internalProject,
              internalFiles,
              'exec',
              '-T',
              'database',
              'createdb',
              '-U',
              'postgres',
              '-O',
              'observed',
              name
            )
          }
        }
      )
      await suite.test(
        'external mode runs only the app against a database outside its stack',
        async () => {
          externalStarted = true
          compose(
            externalFile,
            externalProject,
            externalFiles,
            'up',
            '--detach',
            '--wait',
            '--wait-timeout',
            '90'
          )
          const url = composeUrl(externalFile, externalProject, externalFiles)
          await healthy(url)
          assert.deepEqual(await (await fetch(url + '/api/observe/auth/time-zone')).json(), {
            timeZone: 'Asia/Makassar'
          })
          const containers = compose(
            externalFile,
            externalProject,
            externalFiles,
            'ps',
            '--services'
          )
          assert.equal(containers, 'app')
        }
      )
      await suite.test(
        'docker run accepts connection fields from env-file and overrides with -e',
        async () => {
          docker(
            'run',
            '--detach',
            '--name',
            rawContainer,
            '--network',
            internalProject + '_default',
            '--publish',
            '127.0.0.1::3000',
            '--env-file',
            runFile,
            '-e',
            'OBSERVE_TIMEZONE=UTC',
            image
          )
          rawStarted = true
          const url = 'http://' + docker('port', rawContainer, '3000/tcp')
          await healthy(url)
          assert.deepEqual(await (await fetch(url + '/api/observe/auth/time-zone')).json(), {
            timeZone: 'UTC'
          })
        }
      )
      await suite.test(
        'daily log volume stays writable with a read-only app, persists shutdown, and stops writing when disabled',
        async () => {
          writeSettings(internalFile, {
            ...internalSettings,
            OBSERVE_LOG_ENABLED: 'true'
          })
          compose(
            internalFile,
            internalProject,
            internalFiles,
            'up',
            '--detach',
            '--force-recreate',
            '--wait',
            '--wait-timeout',
            '90',
            'app'
          )
          const url = composeUrl(internalFile, internalProject, internalFiles)
          await healthy(url)
          const response = await fetch(url + '/api/observe/auth/config?code=private-logging-query')
          const requestId = response.headers.get('x-request-id')
          assert.ok(requestId)
          const appId = compose(internalFile, internalProject, internalFiles, 'ps', '-q', 'app')
          assert.equal(
            docker('inspect', appId, '--format', '{{.HostConfig.ReadonlyRootfs}}'),
            'true'
          )
          await delay(100)
          const read = `const fs=require('node:fs'); const files=fs.readdirSync('/app/logs').filter(x=>/^observed-.*\\.log$/.test(x)); const text=files.map(x=>fs.readFileSync('/app/logs/'+x,'utf8')).join(''); const rows=text.trim().split('\\n').filter(Boolean).map(x=>JSON.parse(x)); console.log(JSON.stringify({count:rows.length,stopped:rows.some(x=>x.event==='application.stopped'),hasRequest:rows.some(x=>x.data.requestId===${JSON.stringify(requestId)}),leaked:text.includes('private-logging-query')}))`
          const sample = JSON.parse(
            compose(
              internalFile,
              internalProject,
              internalFiles,
              'exec',
              '-T',
              'app',
              'bun',
              '--no-env-file',
              '-e',
              read
            )
          )
          assert.ok(sample.hasRequest)
          assert.equal(sample.leaked, false)
          compose(internalFile, internalProject, internalFiles, 'stop', 'app')
          const volumeRead = read.replaceAll('/app/logs', '/logs')
          const stopped = JSON.parse(
            docker(
              'run',
              '--rm',
              '--network',
              'none',
              '--mount',
              'type=volume,source=' + internalProject + '_app_logs,target=/logs,readonly',
              '--entrypoint',
              'bun',
              image,
              '--no-env-file',
              '-e',
              volumeRead
            )
          )
          assert.ok(stopped.stopped)
          writeSettings(internalFile, {
            ...internalSettings,
            OBSERVE_LOG_ENABLED: 'false'
          })
          compose(
            internalFile,
            internalProject,
            internalFiles,
            'up',
            '--detach',
            '--force-recreate',
            '--wait',
            '--wait-timeout',
            '90',
            'app'
          )
          const disabledUrl = composeUrl(internalFile, internalProject, internalFiles)
          await healthy(disabledUrl)
          assert.equal(
            (await fetch(disabledUrl + '/api/observe/auth/config')).headers.get('x-request-id'),
            null
          )
          const disabled = JSON.parse(
            compose(
              internalFile,
              internalProject,
              internalFiles,
              'exec',
              '-T',
              'app',
              'bun',
              '--no-env-file',
              '-e',
              read
            )
          )
          assert.equal(disabled.count, stopped.count)
        }
      )
    } finally {
      if (rawStarted) {
        docker('rm', '--force', rawContainer)
      }

      if (externalStarted) {
        compose(externalFile, externalProject, externalFiles, 'down', '--volumes')
      }

      if (internalStarted) {
        compose(internalFile, internalProject, internalFiles, 'down', '--volumes')
      }

      if (!process.env.DOCKER_TEST_IMAGE) {
        docker('image', 'rm', image)
      }

      rmSync(directory, {
        recursive: true,
        force: true
      })
    }
  }
)
