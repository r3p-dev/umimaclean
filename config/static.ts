import { defineConfig } from '@adonisjs/static'

const staticServerConfig = defineConfig({
  enabled: true,

  prefixes: ['/assets', '/icons', '/images', '/tiles', '/site.webmanifest'],

  etag: true,

  lastModified: true,

  dotFiles: 'ignore',
})

export default staticServerConfig
