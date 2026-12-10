import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { CostCategory } from '#enums/cost_category_enum'
import { Role } from '#enums/role_enum'
import OperatingCost from '#models/operating_cost'
import User from '#models/user'

test.group('Owner Reports & Excel Exports Functional (OWN-11, OWN-12)', (group) => {
  group.each.setup(async () => {
    await testUtils.db().seed()
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('OWN-11 / OWN-12: guest redirected and customer/staff refused on /admin/laporan and /admin/ekspor/*', async ({
    client,
  }) => {
    const staff = await User.findByOrFail('role', Role.STAFF)
    const customer = await User.findByOrFail('role', Role.CUSTOMER)

    for (const route of [
      '/admin/laporan',
      '/admin/ekspor/pesanan',
      '/admin/ekspor/pelanggan',
      '/admin/ekspor/laporan',
      '/admin/ekspor/aktivitas',
    ]) {
      const guestRes = await client.get(route).redirects(0)
      guestRes.assertStatus(302)
      guestRes.assertHeader('location', '/staf/masuk')

      const customerRes = await client.get(route).loginAs(customer)
      customerRes.assertStatus(403)

      const staffRes = await client.get(route).loginAs(staff)
      staffRes.assertStatus(403)
    }
  })

  test('OWN-11: owner views /admin/laporan and creates, updates, and deletes operating costs', async ({
    client,
    assert,
  }) => {
    const owner = await User.findByOrFail('role', Role.ADMIN)

    const indexRes = await client.get('/admin/laporan').loginAs(owner).withInertia()
    indexRes.assertStatus(200)
    indexRes.assertInertiaComponent('admin/reports')

    const createRes = await client
      .post('/admin/laporan/biaya')
      .header('Referer', '/admin/laporan')
      .loginAs(owner)
      .withCsrfToken()
      .json({
        category: CostCategory.MATERIALS,
        note: 'Sikat sepatu',
        amount: 45000,
        costDate: '2026-12-10',
      })
      .redirects(0)
    createRes.assertStatus(302)

    const cost = await OperatingCost.findByOrFail('note', 'Sikat sepatu')
    assert.equal(cost.amount, 45000)

    const updateRes = await client
      .put(`/admin/laporan/biaya/${cost.id}`)
      .header('Referer', '/admin/laporan')
      .loginAs(owner)
      .withCsrfToken()
      .json({
        category: CostCategory.OTHER,
        note: 'Sikat & kain lap',
        amount: 55000,
        costDate: '2026-12-10',
      })
      .redirects(0)
    updateRes.assertStatus(302)
    await cost.refresh()
    assert.equal(cost.amount, 55000)

    const deleteRes = await client
      .delete(`/admin/laporan/biaya/${cost.id}`)
      .header('Referer', '/admin/laporan')
      .loginAs(owner)
      .withCsrfToken()
      .redirects(0)
    deleteRes.assertStatus(302)
    assert.isNull(await OperatingCost.find(cost.id))
  })

  test('OWN-12: owner downloads valid xlsx files for all four owner tables', async ({
    client,
    assert,
  }) => {
    const owner = await User.findByOrFail('role', Role.ADMIN)

    for (const route of [
      '/admin/ekspor/pesanan',
      '/admin/ekspor/pelanggan',
      '/admin/ekspor/laporan',
      '/admin/ekspor/aktivitas',
    ]) {
      const res = await client.get(route).loginAs(owner)
      res.assertStatus(200)
      res.assertHeader(
        'content-type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      )
      assert.include(res.header('content-disposition') ?? '', '.xlsx')
      assert.isAtLeast(Buffer.byteLength(res.text() ?? ''), 100)
    }
  })
})
