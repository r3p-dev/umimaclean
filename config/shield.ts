import app from '@adonisjs/core/services/app'
import { defineConfig } from '@adonisjs/shield'

const shieldConfig = defineConfig({
  // Content Security Policy (ARCHITECTURE §1.2 rule 1, D140): scripts only from our origin with
  // the per-request nonce, plus Cloudflare Turnstile's documented host; everything else ours.
  csp: {
    enabled: true,

    directives: {
      defaultSrc: [`'self'`],
      scriptSrc: [`'self'`, '@nonce', 'https://challenges.cloudflare.com'],
      // Sonner adds its toast CSS as a <style> without a nonce, first empty and then filled: the
      // two hashes allow exactly those (D140); a Sonner update that changes its CSS fails the
      // browser tests until the hash is updated.
      styleSrc: [
        `'self'`,
        '@nonce',
        `'sha256-StEaX+se6YS7pqjzrzMIA0KaX9zF/8zAhvQXZAe5epY='`,
        `'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='`,
      ],
      // Server-rendered `style` attributes (positions and widths computed per page) need this;
      // <style> elements stay limited to the nonce (D140).
      styleSrcAttr: [`'unsafe-inline'`],
      imgSrc: [`'self'`, 'data:', 'blob:'],
      fontSrc: [`'self'`],
      // Outside production pages come from Vite's dev server, which opens its hot-reload socket
      // on localhost (D140).
      connectSrc: app.inProduction ? [`'self'`] : [`'self'`, 'ws://localhost:*'],
      workerSrc: [`'self'`, 'blob:'],
      frameSrc: ['https://challenges.cloudflare.com'],
      objectSrc: [`'none'`],
      baseUri: [`'self'`],
      formAction: [`'self'`],
      frameAncestors: [`'none'`],
    },

    reportOnly: false,
  },

  csrf: {
    enabled: true,

    exceptRoutes: ['/webhooks/payment'],

    enableXsrfCookie: true,

    methods: ['POST', 'PUT', 'PATCH', 'DELETE'],
  },

  xFrame: {
    enabled: true,

    action: 'DENY',
  },

  hsts: {
    enabled: true,

    maxAge: '180 days',
  },

  contentTypeSniffing: {
    enabled: true,
  },
})

export default shieldConfig
