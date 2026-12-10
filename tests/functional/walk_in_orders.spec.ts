import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { ReturnMethod } from '#enums/return_method_enum'
import { Role } from '#enums/role_enum'
import { ServiceType } from '#enums/service_type_enum'
import CustomerAddress from '#models/customer_address'
import Order from '#models/order'
import OrderItem from '#models/order_item'
import OrderPhoto from '#models/order_photo'
import Service from '#models/service'
import User from '#models/user'
import ProofPhotoService from '#services/proof_photo_service'
import { fakeWhatsApp } from '../helpers/fake_whatsapp_service.js'

const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])
const COBLONG = { lat: -6.881768, lng: 107.61421 }
const CILEUNYI = { lat: -6.925479, lng: 107.742516 }

test.group('Walk-in orders (STAFF-12, STAFF-13, GUEST-7)', (group) => {
  let tmpDir: string

  group.each.setup(async () => {
    await testUtils.db().seed()
    fakeWhatsApp.clear()
    tmpDir = path.resolve('tmp/test-walkin-func-photos')
    await mkdir(tmpDir, { recursive: true })
    return testUtils.db().wrapInGlobalTransaction()
  })

  group.each.teardown(async () => {
    await rm(tmpDir, { recursive: true, force: true })
    await rm(new ProofPhotoService().storageRoot(), { recursive: true, force: true })
  })

  async function makeStaff(phone = '6281300009101') {
    return User.create({
      fullName: 'Staf Walk-in',
      phone,
      password: 'password123',
      role: Role.STAFF,
      isActive: true,
    })
  }

  async function makeCustomer(phone = '6281200009101') {
    return User.create({
      fullName: 'Pelanggan Walk-in',
      phone,
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })
  }

  test('refuses guests and customers on /staf/transaksi', async ({ client }) => {
    const customer = await makeCustomer('6281200009102')

    const guestRes = await client.get('/staf/transaksi').redirects(0)
    guestRes.assertStatus(302)
    guestRes.assertHeader('location', '/staf/masuk')

    const custRes = await client.get('/staf/transaksi').loginAs(customer)
    custRes.assertStatus(403)

    const lookupCust = await client
      .get('/staf/transaksi/cari-pelanggan')
      .qs({ phone: '081200009102' })
      .loginAs(customer)
    lookupCust.assertStatus(403)
  })

  test('phone lookup returns customer and primary address when found (STAFF-12, GUEST-7)', async ({
    client,
    assert,
  }) => {
    const staff = await makeStaff('6281300009103')
    const customer = await makeCustomer('6281200009103')
    const address = await CustomerAddress.create({
      userId: customer.id,
      label: 'Rumah',
      recipientName: customer.fullName,
      recipientPhone: customer.phone,
      addressText: 'Jl. Dago Atas No. 12',
      details: null,
      lat: COBLONG.lat,
      lng: COBLONG.lng,
      street: 'Jl. Dago',
      kelurahan: 'Dago',
      kecamatan: 'Coblong',
      city: 'Kota Bandung',
      isPrimary: true,
    })

    const foundRes = await client
      .get('/staf/transaksi/cari-pelanggan')
      .qs({ phone: '081200009103' })
      .loginAs(staff)
    foundRes.assertStatus(200)
    assert.equal(foundRes.body().found, true)
    assert.equal(foundRes.body().name, 'Pelanggan Walk-in')
    assert.equal(foundRes.body().primaryAddress.id, address.id)

    const missingRes = await client
      .get('/staf/transaksi/cari-pelanggan')
      .qs({ phone: '081299998888' })
      .loginAs(staff)
    missingRes.assertStatus(200)
    assert.equal(missingRes.body().found, false)
  })

  test('POST /staf/transaksi creates walk-in at in_inspection, redirects to inspection, and sends no message (STAFF-12, STAFF-13)', async ({
    client,
    assert,
  }) => {
    const staff = await makeStaff('6281300009104')
    const photoPath = path.join(tmpDir, 'intake.jpg')
    await writeFile(photoPath, VALID_JPEG)

    const res = await client
      .post('/staf/transaksi')
      .loginAs(staff)
      .withCsrfToken()
      .field('phone', '081234569104')
      .field('name', 'Tamu Kasir')
      .field('shoeCount', '2')
      .field('bagCount', '0')
      .field('helmetCount', '1')
      .field('returnMethod', ReturnMethod.STORE)
      .field('note', 'Cek bagian dalam')
      .field('requestKey', 'walkin-func-1')
      .file('photos', photoPath)
      .redirects(0)

    const walkInCustomer = await User.findByOrFail('phone', '6281234569104')
    assert.isFalse(walkInCustomer.isRegistered())
    const order = await Order.query()
      .where('source', OrderSource.WALK_IN)
      .where('user_id', walkInCustomer.id)
      .firstOrFail()

    res.assertStatus(302)
    res.assertHeader('location', `/staf/proses/${order.id}/periksa`)
    assert.equal(order.status, OrderStatus.IN_INSPECTION)
    assert.lengthOf(await OrderItem.query().where('order_id', order.id), 3)
    assert.lengthOf(await OrderPhoto.query().where('order_id', order.id), 1)
    assert.lengthOf(fakeWhatsApp.getDispatchedMessages(), 0)
  })

  test('refuses delivery pin outside active service area (AREA-4)', async ({ client }) => {
    const staff = await makeStaff('6281300009105')
    const photoPath = path.join(tmpDir, 'intake-outside.jpg')
    await writeFile(photoPath, VALID_JPEG)

    const res = await client
      .post('/staf/transaksi')
      .loginAs(staff)
      .withCsrfToken()
      .header('Accept', 'application/json')
      .field('phone', '081234569105')
      .field('name', 'Tamu Luar Area')
      .field('shoeCount', '1')
      .field('bagCount', '0')
      .field('helmetCount', '0')
      .field('returnMethod', ReturnMethod.DELIVERY)
      .field('deliveryAddressMode', 'typed')
      .field('deliveryAddressText', 'Jl. Cileunyi Raya No. 1')
      .field('deliveryLat', String(CILEUNYI.lat))
      .field('deliveryLng', String(CILEUNYI.lng))
      .field('requestKey', 'walkin-func-outside')
      .file('photos', photoPath)

    res.assertStatus(422)
  })

  test('saving inspection on walk-in order redirects to /staf/transaksi/:id/bayar', async ({
    client,
    assert,
  }) => {
    const staff = await makeStaff('6281300009106')
    const service = await Service.query()
      .where('is_active', true)
      .where('type', ServiceType.MAIN)
      .firstOrFail()

    const walkInCustomer = await User.create({
      fullName: 'Tamu Periksa',
      phone: '6281234569106',
      password: 'walkin-unshared-password',
      role: Role.CUSTOMER,
      isActive: false,
    })
    const walkIn = await Order.create({
      userId: walkInCustomer.id,
      status: OrderStatus.IN_INSPECTION,
      source: OrderSource.WALK_IN,
      returnMethod: ReturnMethod.STORE,
      requestKey: 'walkin-func-inspect',
    })

    const res = await client
      .post(`/staf/proses/${walkIn.id}/periksa`)
      .loginAs(staff)
      .withCsrfToken()
      .json({
        items: [
          {
            itemKind: 'shoe',
            brand: 'Nike',
            name: 'Sneakers',
            size: '42',
            mainServiceId: service.id,
            mainChargedPrice: service.price,
            addons: [],
          },
        ],
      })
      .redirects(0)

    res.assertStatus(302)
    res.assertHeader('location', `/staf/transaksi/${walkIn.id}/bayar`)
    await walkIn.refresh()
    assert.equal(walkIn.status, OrderStatus.AWAITING_PAYMENT)
  })
})
