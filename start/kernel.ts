import dns from 'node:dns'
import net from 'node:net'
import router from '@adonisjs/core/services/router'
import server from '@adonisjs/core/services/server'

// D121: prefer IPv4 and disable Happy Eyeballs family autoselection so outbound fetch()
// (Belibayar, Fonnte, Turnstile) does not stall with ENETUNREACH/ETIMEDOUT on IPv4-only hosts.
dns.setDefaultResultOrder('ipv4first')
net.setDefaultAutoSelectFamily(false)

server.errorHandler(() => import('#exceptions/handler'))

server.use([
  () => import('#middleware/health_probe_middleware'),
  () => import('#middleware/container_bindings_middleware'),
  () => import('@adonisjs/static/static_middleware'),
  () => import('@adonisjs/cors/cors_middleware'),
  () => import('@adonisjs/vite/vite_middleware'),
  () => import('#middleware/inertia_middleware'),
])

router.use([
  () => import('@adonisjs/core/bodyparser_middleware'),
  () => import('@adonisjs/session/session_middleware'),
  () => import('@adonisjs/shield/shield_middleware'),
  () => import('@adonisjs/auth/initialize_auth_middleware'),
  () => import('#middleware/silent_auth_middleware'),
  () => import('#middleware/initialize_bouncer_middleware'),
])

export const middleware = router.named({
  guest: () => import('#middleware/guest_middleware'),
  auth: () => import('#middleware/auth_middleware'),
  customer: () => import('#middleware/customer_middleware'),
  staff: () => import('#middleware/staff_middleware'),
  admin: () => import('#middleware/admin_middleware'),
})
