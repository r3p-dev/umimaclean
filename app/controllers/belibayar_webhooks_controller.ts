import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import PaymentService from '#services/payment_service'

// PAY-2: receives Belibayar payment & withdrawal webhooks (CSRF-exempt in config/shield.ts).
@inject()
export default class BelibayarWebhooksController {
  constructor(protected paymentService: PaymentService) {}

  async handle({ request, response }: HttpContext) {
    const rawBody = request.raw() ?? ''
    const signature = request.header('x-belibayar-signature')

    const result = await this.paymentService.handleWebhook(rawBody, signature)
    logger.info({ ignored: result.ignored, changed: result.changed }, 'Belibayar webhook processed')
    return response.ok({ success: true, ignored: result.ignored, changed: result.changed })
  }
}
