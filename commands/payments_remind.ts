import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import PaymentService from '#services/payment_service'

export default class PaymentsRemind extends BaseCommand {
  static override commandName = 'payments:remind'
  static override description =
    'Kirim pengingat pembayaran WhatsApp untuk pesanan online yang belum lunas (PAY-6)'

  static override options: CommandOptions = {
    startApp: true,
  }

  override async run() {
    const paymentService = await this.app.container.make(PaymentService)
    const result = await paymentService.sendDuePaymentReminders()

    if (result.skippedDisabled) {
      this.logger.info(
        'WhatsApp dinonaktifkan (WHATSAPP_ENABLED=false); pengingat pembayaran dilewati.'
      )
      return
    }

    if (result.skippedOutsideWindow) {
      this.logger.info('Di luar jam pengingat (10:00–15:00 Asia/Jakarta); tidak ada pesan dikirim.')
      return
    }

    this.logger.info(
      `Pengingat pembayaran selesai: ${result.sent} terkirim dari ${result.checked} pesanan menunggu pembayaran.`
    )
  }
}
