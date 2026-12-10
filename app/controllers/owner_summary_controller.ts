import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import OwnerReportService from '#services/owner_report_service'

@inject()
export default class OwnerSummaryController {
  constructor(private ownerReportService: OwnerReportService) {}

  /**
   * Renders the owner dashboard summary (OWN-2).
   */
  async index({ inertia }: HttpContext) {
    const summary = await this.ownerReportService.getSummary()
    return inertia.render('admin/dashboard', { summary })
  }
}
