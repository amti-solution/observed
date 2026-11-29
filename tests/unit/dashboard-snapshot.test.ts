import { test } from 'node:test'
import assert from 'node:assert/strict'
import { snapshotFilename } from '~~/app/features/dashboards/infrastructure/dashboard-snapshot'

test('snapshot filenames preserve readable names without path/control characters and identify the capture time', () => {
  const time = new Date('2026-11-29T10:00:00.123Z')
  assert.equal(
    snapshotFilename('Bridge / tilt: A', 'svg', time),
    'Bridge  tilt A-2026-11-29T10-00-00.123Z.svg'
  )
  assert.equal(snapshotFilename('..\\/\n', 'png', time), 'snapshot-2026-11-29T10-00-00.123Z.png')
  assert.ok(snapshotFilename('Suhu jembatan °C', 'png', time).startsWith('Suhu jembatan °C-'))
})
