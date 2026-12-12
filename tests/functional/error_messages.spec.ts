import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import User from '#models/user'
import { Role } from '#enums/role_enum'

test.group('Framework refusals speak Indonesian (NFR-6, D138)', (group) => {
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())

  test('a form sent without a valid CSRF token goes back with an Indonesian toast', async ({
    client,
  }) => {
    const customer = await User.create({
      fullName: 'Rina Wulandari',
      phone: '6281200000991',
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })

    const response = await client
      .put('/profil')
      .withInertia()
      .header('Referer', '/profil/ubah')
      .form({ fullName: 'Rina W' })
      .loginAs(customer)
      .redirects(0)

    // Inertia turns a redirect after PUT into 303.
    response.assertStatus(303)
    response.assertHeader('location', '/profil/ubah')
    response.assertFlashMessage(
      'error',
      'Halaman sudah terlalu lama terbuka. Muat ulang halaman, lalu coba lagi.'
    )
  })
})
