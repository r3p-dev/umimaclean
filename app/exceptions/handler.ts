import app from '@adonisjs/core/services/app'
import { Exception } from '@adonisjs/core/exceptions'
import { errors as bouncerErrors } from '@adonisjs/bouncer'
import { errors as shieldErrors } from '@adonisjs/shield'
import { ExceptionHandler, type HttpContext } from '@adonisjs/core/http'
import type { StatusPageRange, StatusPageRenderer } from '@adonisjs/core/types/http'

// A refused action: an Exception the services throw with an Indonesian message ("Pesanan ini
// sudah dibayar.", Belibayar unreachable). Framework errors carry an E_* code; ours carry none.
function isRefusedAction(error: unknown): error is Exception {
  return error instanceof Exception && error.code === undefined
}

export default class HttpExceptionHandler extends ExceptionHandler {
  protected override debug = !app.inProduction

  // Outside production the debug page shows the error instead of the status page.
  protected override renderStatusPages = app.inProduction

  protected override statusPages: Record<StatusPageRange, StatusPageRenderer> = {
    '404': (_, { inertia }) => inertia.render('errors/not_found', {}),
    '500..599': (_, { inertia }) => inertia.render('errors/server_error', {}),
  }

  // A button pressed on a page (an Inertia form or action) that the rules refuse goes back to
  // that page with the message as a toast, instead of a status page (NFR-4, NFR-6, D138).
  override async handle(error: unknown, ctx: HttpContext) {
    // Bouncer's own refusal text is English ("Access denied"). A refused page shows the
    // not-found page, which reveals nothing about the order; a refused action says why (D138).
    if (error instanceof bouncerErrors.E_AUTHORIZATION_FAILURE) {
      if (ctx.request.method() === 'GET' && ctx.request.accepts(['html', 'json']) === 'html') {
        ctx.response.status(403)
        return ctx.inertia.render('errors/not_found', {})
      }
      error.message = 'Anda tidak punya akses untuk tindakan ini.'
    }
    // Shield's text is English too; it shows as a toast after a page was left open too long.
    if (error instanceof shieldErrors.E_BAD_CSRF_TOKEN) {
      error.message = 'Halaman sudah terlalu lama terbuka. Muat ulang halaman, lalu coba lagi.'
    }
    if (
      isRefusedAction(error) &&
      ctx.request.header('x-inertia') &&
      ctx.request.method() !== 'GET'
    ) {
      ctx.session.flash('error', error.message)
      return ctx.response.redirect().back()
    }
    return super.handle(error, ctx)
  }
}
