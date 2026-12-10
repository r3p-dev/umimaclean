import { defineConfig } from '@adonisjs/transmit'

export default defineConfig({
  // D134: 30s heartbeat keeps SSE connections alive through proxies and Cloudflare tunnels (~100s idle timeout).
  pingInterval: '30s',
  transport: null,
})
