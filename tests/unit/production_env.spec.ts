import { test } from '@japa/runner'
import { productionEnvProblems } from '#start/env'

function envOf(values: Record<string, unknown>) {
  return {
    get: (key: string, fallback?: unknown) => values[key] ?? fallback,
  } as Parameters<typeof productionEnvProblems>[0]
}

const THESIS_PRODUCTION = {
  NODE_ENV: 'production',
  SESSION_DRIVER: 'database',
  LIMITER_STORE: 'database',
  WHATSAPP_ENABLED: false,
  TURNSTILE_ENABLED: true,
  TURNSTILE_SITE_KEY: 'site-key',
  TURNSTILE_SECRET_KEY: 'secret-key',
  BELIBAYAR_API_KEY: 'byr_live_key',
  BELIBAYAR_SECRET: 'secret',
  BELIBAYAR_WEBHOOK_SECRET: 'webhook-secret',
}

test.group('Production environment check (ARCHITECTURE §1.2 rule 7, D139)', () => {
  test('the thesis production settings pass; development is never checked', ({ assert }) => {
    assert.deepEqual(productionEnvProblems(envOf(THESIS_PRODUCTION)), [])
    assert.deepEqual(productionEnvProblems(envOf({ NODE_ENV: 'development' })), [])
  })

  test('a switched-on feature without its keys is refused', ({ assert }) => {
    const problems = productionEnvProblems(
      envOf({
        ...THESIS_PRODUCTION,
        SESSION_DRIVER: 'cookie',
        WHATSAPP_ENABLED: true,
        TURNSTILE_SECRET_KEY: undefined,
        BELIBAYAR_WEBHOOK_SECRET: undefined,
      })
    )
    assert.lengthOf(problems, 4)
  })
})
