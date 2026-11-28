import { test } from 'node:test'
import assert from 'node:assert/strict'
import { baseUrl } from './environment.mjs'

test('API accepts all origins and preflights while retaining authentication', async () => {
  for (const origin of [
    'https://external.example.test',
    'http://localhost:4000',
    'null',
    undefined
  ]) {
    const headers = {
      'Content-Type': 'application/json',
      'Sec-Fetch-Site': 'cross-site',
      ...(origin ? { Origin: origin } : {})
    }
    const response = await fetch(baseUrl + '/api/observe/auth/sign-in', {
      method: 'POST',
      headers,
      body: '{}'
    })
    assert.equal(response.status, 422, 'Origin must not block payload validation: ' + origin)

    if (origin) {
      assert.equal(response.headers.get('access-control-allow-origin'), origin)
      assert.equal(response.headers.get('access-control-allow-credentials'), 'true')
    }

    const protectedResponse = await fetch(baseUrl + '/api/observe/queries', {
      method: 'POST',
      headers,
      body: '{}'
    })
    assert.equal(protectedResponse.status, 401, 'Origin acceptance must not bypass authentication')
  }

  const preflight = await fetch(baseUrl + '/api/observe/queries', {
    method: 'OPTIONS',
    headers: {
      'Origin': 'https://external.example.test',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type'
    }
  })
  assert.equal(preflight.status, 204)
  assert.equal(
    preflight.headers.get('access-control-allow-origin'),
    'https://external.example.test'
  )
  assert.ok(preflight.headers.get('access-control-allow-methods').includes('POST'))
  assert.ok(preflight.headers.get('access-control-allow-headers').includes('authorization'))
})
