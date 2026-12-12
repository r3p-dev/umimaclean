import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { healthChecks } from '#start/health'

// The liveness and readiness probes (D143) answer here, before the router's middleware: as routes
// they would open a session and a CSRF cookie on every probe, a session row every 30 seconds.
// Both are public, so they answer with check names and statuses only; the full report (paths,
// sizes, process details) goes to the log when it is not ok.
export default class HealthProbeMiddleware {
  async handle({ request, response, logger }: HttpContext, next: NextFn) {
    if (request.method() !== 'GET') return next()

    // The container HEALTHCHECK: the process answers. A restart helps only when this fails.
    if (request.url() === '/health/live') {
      return response.ok({ status: 'ok' })
    }

    if (request.url() === '/health/ready') {
      const report = await healthChecks.run()
      if (report.status !== 'ok') {
        logger.warn({ report }, 'Health report is not ok')
      }
      const body = {
        status: report.status,
        checks: report.checks.map((check) => ({ name: check.name, status: check.status })),
      }
      return report.isHealthy ? response.ok(body) : response.serviceUnavailable(body)
    }

    return next()
  }
}
