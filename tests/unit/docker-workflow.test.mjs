import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('Docker workflow accepts release versions and emits separate GitHub job outputs', () => {
  const workflow = readFileSync('.github/workflows/docker-publish.yml', 'utf8')
  const script = workflow.split('node --input-type=module <<\'JS\'\n')[1].split('\n          JS')[0]
  const directory = mkdtempSync(join(tmpdir(), 'observed-workflow-output-'))

  try {
    for (const [tag, prerelease, version, stable] of [
      ['v1.0.0', 'false', '1.0.0', 'true'],
      ['1.2.3', 'false', '1.2.3', 'true'],
      ['v1.2.3-rc.1', 'false', '1.2.3-rc.1', 'false'],
      ['v1.2.3', 'true', '1.2.3', 'false']
    ]) {
      const output = join(directory, tag + prerelease)
      execFileSync('node', ['--input-type=module'], {
        input: script,
        env: {
          PATH: process.env.PATH,
          RELEASE_TAG: tag,
          PRERELEASE: prerelease,
          DOCKERHUB_NAMESPACE: 'amtisolustion',
          DOCKERHUB_REPOSITORY: 'observed',
          GITHUB_OUTPUT: output
        },
        stdio: ['pipe', 'pipe', 'pipe']
      })
      assert.deepEqual(readFileSync(output, 'utf8').trim().split('\n'), [
        `tag=${tag}`,
        `version=${version}`,
        'image=amtisolustion/observed',
        `stable=${stable}`
      ])
    }

    for (const tag of ['main', 'v01.0.0', 'v1.2', 'v1.2.3; echo unsafe']) {
      assert.throws(() =>
        execFileSync('node', ['--input-type=module'], {
          input: script,
          env: {
            PATH: process.env.PATH,
            RELEASE_TAG: tag,
            DOCKERHUB_NAMESPACE: 'amtisolustion',
            DOCKERHUB_REPOSITORY: 'observed',
            GITHUB_OUTPUT: join(directory, 'invalid')
          },
          stdio: ['pipe', 'pipe', 'pipe']
        })
      )
    }
  } finally {
    rmSync(directory, {
      recursive: true,
      force: true
    })
  }
})
