import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const root = fileURLToPath(new URL('../../', import.meta.url))
const argumentsList = process.argv.slice(2)
const image = argumentsList[0]
const output = resolve(argumentsList[1] || 'dist/observed-docker.tar.gz')
if (argumentsList.length > 2 || !/^[a-z0-9][a-z0-9_-]*\/[a-z0-9][a-z0-9._-]*:[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,127}$/.test(image || '')) {
  throw new Error('Usage: node tooling/release/docker-bundle.mjs DOCKERHUB_NAMESPACE/observed:VERSION [OUTPUT.tar.gz]')
}
if (existsSync(output)) throw new Error('Refusing to replace an existing distribution archive.')
const directory = mkdtempSync(join(tmpdir(), 'observed-docker-bundle-'))
const bundle = join(directory, 'observed')
try {
  mkdirSync(join(bundle, 'docker'), { recursive: true })
  for (const name of ['compose.yaml', 'compose.postgres.yaml', 'LICENSE', 'docker/init-database.sh', 'docker/setup.sh', 'docker/compose.sh', 'docker/backup.sh']) {
    cpSync(join(root, name), join(bundle, name))
  }
  const template = readFileSync(join(root, 'docker/.env.example'), 'utf8').replace(/^OBSERVE_IMAGE=.*$/m, 'OBSERVE_IMAGE=' + image)
  writeFileSync(join(bundle, 'docker/.env.example'), template)
  writeFileSync(join(bundle, 'README.md'), readFileSync(join(root, 'docker/README.md'), 'utf8').replaceAll('DOCKERHUB_NAMESPACE/observed:VERSION', image))
  mkdirSync(dirname(output), { recursive: true })
  execFileSync('tar', ['-czf', output, '-C', directory, 'observed'], { stdio: 'pipe' })
  console.log('Docker installation bundle: ' + output)
} finally { rmSync(directory, { recursive: true, force: true }) }
