import { Env } from '@adonisjs/core/env'

export default await Env.create(new URL('../', import.meta.url), {
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.string(),

  APP_KEY: Env.schema.secret(),
  APP_URL: Env.schema.string({ format: 'url', tld: false }),
  TRUSTED_PROXIES: Env.schema.string.optional(),

  SESSION_DRIVER: Env.schema.enum(['cookie', 'memory', 'database'] as const),

  DB_HOST: Env.schema.string({ format: 'host' }),
  DB_PORT: Env.schema.number(),
  DB_USER: Env.schema.string(),
  DB_PASSWORD: Env.schema.string.optional(),
  DB_DATABASE: Env.schema.string(),

  ADMIN_PHONE: Env.schema.string.optional(),
  WHATSAPP_ENABLED: Env.schema.boolean.optional(),
  WHATSAPP_ALLOWED_PHONES: Env.schema.string.optional(),
  FONNTE_TOKEN: Env.schema.string.optional(),

  LIMITER_STORE: Env.schema.enum.optional(['database', 'memory'] as const),

  TURNSTILE_SITE_KEY: Env.schema.string.optional(),
  TURNSTILE_SECRET_KEY: Env.schema.string.optional(),
  TURNSTILE_ENABLED: Env.schema.boolean.optional(),

  MAP_TILES_FILE: Env.schema.string.optional(),

  UPLOAD_DIR: Env.schema.string.optional(),
  OSRM_URL: Env.schema.string.optional({ format: 'url', tld: false }),
  OSRM_TIMEOUT_MS: Env.schema.number.optional(),

  BELIBAYAR_API_KEY: Env.schema.string.optional(),
  BELIBAYAR_SECRET: Env.schema.string.optional(),
  BELIBAYAR_WEBHOOK_SECRET: Env.schema.string.optional(),
  BELIBAYAR_SANDBOX: Env.schema.boolean.optional(),
})
