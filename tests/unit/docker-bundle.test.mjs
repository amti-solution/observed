import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('Docker client bundle pins the image and excludes application source and local secrets', () => {
  const directory = mkdtempSync(join(tmpdir(), 'observed-bundle-test-'))
  const archive = join(directory, 'install.tar.gz')

  try {
    execFileSync('node', ['tooling/release/docker-bundle.mjs', 'example/observed:1.2.3', archive], {
      stdio: 'pipe'
    })
    const files = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' })
      .split('\n')
      .filter(Boolean)

    for (const required of [
      'observed/compose.yaml',
      'observed/.env.docker.example',
      'observed/README.md',
      'observed/LICENSE',
      'observed/NOTICE'
    ]) {
      assert.ok(files.includes(required), required)
    }

    assert.ok(
      files.every(
        file =>
          !/(?:^|\/)(?:app|server|node_modules|\.git|\.env\.docker|compose\.build\.yaml|Dockerfile)(?:\/|$)/.test(
            file
          )
      )
    )
    execFileSync('tar', ['-xzf', archive, '-C', directory])
    const root = join(directory, 'observed')
    assert.match(readFileSync(join(root, 'LICENSE'), 'utf8'), /Apache License[\s\S]*Version 2\.0/)
    assert.equal(readFileSync(join(root, 'NOTICE'), 'utf8'), readFileSync('NOTICE', 'utf8'))
    assert.match(
      readFileSync(join(root, '.env.docker.example'), 'utf8'),
      /^OBSERVE_IMAGE=example\/observed:1\.2\.3$/m
    )
    assert.ok(!readFileSync(join(root, 'README.md'), 'utf8').includes('DOCKERHUB_NAMESPACE'))
    assert.equal(files.filter(file => !file.endsWith('/')).length, 5)
    assert.equal(existsSync(join(root, '.env.docker')), false)
    assert.throws(() =>
      execFileSync(
        'node',
        ['tooling/release/docker-bundle.mjs', 'example/observed:2.0.0', archive],
        { stdio: 'pipe' }
      )
    )
    const fresh = join(directory, 'invalid.tar.gz')
    assert.throws(() =>
      execFileSync('node', ['tooling/release/docker-bundle.mjs', 'invalid image; command', fresh], {
        stdio: 'pipe'
      })
    )
    assert.equal(existsSync(fresh), false)
  } finally {
    rmSync(directory, {
      recursive: true,
      force: true
    })
  }
})
