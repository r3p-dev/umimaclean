import { test } from '@japa/runner'

test.group('Content Security Policy (ARCHITECTURE §1.2 rule 1, D140)', () => {
  test('every page is served with the enforced policy and a fresh nonce on its scripts', async ({
    client,
    assert,
  }) => {
    const first = await client.get('/')
    const second = await client.get('/')
    const policy: string = first.header('content-security-policy') ?? ''

    assert.isUndefined(first.header('content-security-policy-report-only'))
    assert.include(policy, "default-src 'self'")
    assert.include(policy, "script-src 'self' 'nonce-")
    assert.include(policy, 'https://challenges.cloudflare.com')
    assert.include(policy, "connect-src 'self'")
    assert.include(policy, "object-src 'none'")
    assert.include(policy, "frame-ancestors 'none'")
    assert.notInclude(policy, "'unsafe-eval'")

    const nonce = policy.match(/'nonce-([^']+)'/)![1]
    assert.include(first.text(), `nonce="${nonce}"`)
    assert.notEqual(second.header('content-security-policy'), policy)
  })
})
