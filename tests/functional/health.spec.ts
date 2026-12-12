import { test } from '@japa/runner'

test.group('Health probes (D143)', () => {
  test('liveness answers without touching the database or a session', async ({
    client,
    assert,
  }) => {
    const response = await client.get('/health/live')

    response.assertStatus(200)
    response.assertBody({ status: 'ok' })
    // Answered before the session and CSRF middleware: a probe every 30 s leaves no session row.
    assert.isUndefined(response.header('set-cookie'))
  })

  test('readiness lists each check by name and status only', async ({ client, assert }) => {
    const response = await client.get('/health/ready')

    response.assertStatus(200)
    const body = response.body()
    assert.deepEqual(Object.keys(body), ['status', 'checks'])
    assert.notEqual(body.status, 'error')
    assert.deepEqual(
      body.checks.map((check: { name: string }) => check.name),
      ['Disk space check', 'Memory heap check', 'Database health check (postgres)']
    )
    for (const check of body.checks) {
      assert.deepEqual(Object.keys(check), ['name', 'status'])
    }
    // Nothing about the process or the server leaves the app.
    assert.notInclude(response.text(), 'pid')
    assert.isUndefined(response.header('set-cookie'))
  })
})
