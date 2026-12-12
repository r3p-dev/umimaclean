import app from '@adonisjs/core/services/app'
import { BaseSeeder } from '@adonisjs/lucid/seeders'
import { demoAccountsBanner } from '#database/seeders/user_seeder'
import { Role } from '#enums/role_enum'
import User from '#models/user'

export default class IndexSeeder extends BaseSeeder {
  async #seed(seederModule: { default: typeof BaseSeeder }) {
    await new seederModule.default(this.client).run()
  }

  override async run() {
    // Production seeds once, before the owner edits anything: a second run would overwrite prices
    // and settings and add pickup slots again, so it stops as soon as an owner account exists (D145).
    if (app.inProduction && (await User.findBy('role', Role.ADMIN))) {
      console.log('Data awal sudah ada; seeder produksi tidak dijalankan lagi.')
      return
    }

    await this.#seed(await import('#database/seeders/user_seeder'))
    await this.#seed(await import('#database/seeders/setting_seeder'))
    await this.#seed(await import('#database/seeders/pickup_slot_seeder'))
    await this.#seed(await import('#database/seeders/service_seeder'))
    await this.#seed(await import('#database/seeders/service_area_seeder'))
    // Production gets the reference data and the owner only, never demo customers or orders.
    if (app.inProduction) return

    await this.#seed(await import('#database/seeders/customer_address_seeder'))
    await this.#seed(await import('#database/seeders/order_seeder'))
    await this.#seed(await import('#database/seeders/operating_cost_seeder'))

    // Tests seed on almost every run and production must not print demo passwords.
    if (app.inDev) {
      console.log(demoAccountsBanner())
    }
  }
}
