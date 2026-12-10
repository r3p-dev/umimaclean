import app from '@adonisjs/core/services/app'
import { BaseSeeder } from '@adonisjs/lucid/seeders'
import { DateTime } from 'luxon'
import { CostCategory } from '#enums/cost_category_enum'
import { Role } from '#enums/role_enum'
import { ZONE } from '#helpers/opening_hours'
import { normalizePhone } from '#helpers/phone'
import OperatingCost from '#models/operating_cost'
import User from '#models/user'

export default class extends BaseSeeder {
  override async run() {
    if (app.inTest) {
      return
    }

    const owner = await User.findBy('role', Role.ADMIN)
    if (!owner) {
      return
    }

    const existing = await OperatingCost.query().count('* as total').first()
    if (Number(existing?.$extras.total ?? 0) === 0) {
      const today = DateTime.now().setZone(ZONE).startOf('day')
      await OperatingCost.createMany([
        {
          category: CostCategory.MATERIALS,
          note: 'Sabun & cairan pembersih suede',
          amount: 185000,
          costDate: today.minus({ days: 5 }),
          recordedById: owner.id,
        },
        {
          category: CostCategory.UTILITIES,
          note: 'Listrik & air workshop bulan ini',
          amount: 320000,
          costDate: today.minus({ days: 2 }),
          recordedById: owner.id,
        },
        {
          category: CostCategory.RENT,
          note: 'Sewa tempat workshop',
          amount: 1500000,
          costDate: today.minus({ days: 10 }),
          recordedById: owner.id,
        },
      ])
    }

    const remindedCustomer = await User.findBy('phone', normalizePhone('085299887766'))
    if (remindedCustomer && !remindedCustomer.lastRemindedAt) {
      remindedCustomer.lastRemindedAt = DateTime.now().setZone(ZONE).minus({ days: 3 })
      await remindedCustomer.save()
    }
  }
}
