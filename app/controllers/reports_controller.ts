import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { CostCategory, CostCategoryLabel } from '#enums/cost_category_enum'
import OwnerReportService from '#services/owner_report_service'
import { operatingCostValidator } from '#validators/operating_cost_validator'

@inject()
export default class ReportsController {
  constructor(protected ownerReportService: OwnerReportService) {}

  async index({ request, inertia }: HttpContext) {
    const startDate = request.input('startDate') as string | undefined
    const endDate = request.input('endDate') as string | undefined

    const report = await this.ownerReportService.getReport({
      startDate: startDate ?? null,
      endDate: endDate ?? null,
    })

    const categories = Object.values(CostCategory).map((value) => ({
      value,
      label: CostCategoryLabel[value],
    }))

    return inertia.render('admin/reports', {
      report,
      categories,
    })
  }

  async storeCost({ auth, request, response, session }: HttpContext) {
    const payload = await request.validateUsing(operatingCostValidator)
    await this.ownerReportService.createOperatingCost(auth.getUserOrFail(), payload)

    session.flash('success', 'Biaya operasional berhasil dicatat.')
    return response.redirect().back()
  }

  async updateCost({ auth, params, request, response, session }: HttpContext) {
    const payload = await request.validateUsing(operatingCostValidator)
    await this.ownerReportService.updateOperatingCost(
      auth.getUserOrFail(),
      Number(params.id),
      payload
    )

    session.flash('success', 'Biaya operasional berhasil diperbarui.')
    return response.redirect().back()
  }

  async destroyCost({ auth, params, response, session }: HttpContext) {
    await this.ownerReportService.deleteOperatingCost(auth.getUserOrFail(), Number(params.id))

    session.flash('success', 'Biaya operasional berhasil dihapus.')
    return response.redirect().back()
  }
}
