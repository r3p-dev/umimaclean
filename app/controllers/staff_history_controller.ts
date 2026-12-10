import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import OrderService from '#services/order_service'

@inject()
export default class StaffHistoryController {
  constructor(protected orderService: OrderService) {}

  async index({ auth, inertia }: HttpContext) {
    const entries = await this.orderService.listStaffHistory(auth.getUserOrFail().id)
    return inertia.render('staff/history', { entries })
  }
}
