import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { MultipartFile } from '@adonisjs/core/bodyparser'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import { OrderStatus } from '#enums/order_status_enum'
import { PhotoKind } from '#enums/photo_kind_enum'
import { Role } from '#enums/role_enum'
import { UNLOCKED_ORDERS_SESSION_KEY } from '#helpers/unlocked_orders'
import Order from '#models/order'
import User from '#models/user'
import ProofPhotoService from '#services/proof_photo_service'

const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])

test.group('Proof photos route (PHOTO-2)', (group) => {
  let tmpDir: string

  group.each.setup(async () => {
    await testUtils.db().seed()
    tmpDir = path.resolve('tmp/test-photo-route')
    await mkdir(tmpDir, { recursive: true })
    return testUtils.db().wrapInGlobalTransaction()
  })

  group.each.teardown(async () => {
    await rm(tmpDir, { recursive: true, force: true })
    await rm(new ProofPhotoService().storageRoot(), { recursive: true, force: true })
  })

  test('serves a proof photo only to staff, owner, the customer and an unlocked session (PHOTO-2, GUEST-4)', async ({
    client,
    assert,
  }) => {
    const owner = await User.create({
      fullName: 'Owner Foto',
      phone: '6281100000301',
      password: 'password123',
      role: Role.ADMIN,
      isActive: true,
    })
    const staff = await User.create({
      fullName: 'Staf Foto',
      phone: '6281100000302',
      password: 'password123',
      role: Role.STAFF,
      isActive: true,
    })
    const customer = await User.create({
      fullName: 'Pelanggan Pemilik',
      phone: '6281100000303',
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })
    const otherCustomer = await User.create({
      fullName: 'Pelanggan Lain',
      phone: '6281100000304',
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })

    const order = await Order.create({
      userId: customer.id,
      status: OrderStatus.PICKED_UP,
      pickupDate: DateTime.now(),
      pickupSlotId: null,
      pickupStartsAt: '09:00',
      pickupEndsAt: '12:00',
      note: null,
      requestKey: 'photo-route-1',
    })

    const filePath = path.join(tmpDir, 'sample.jpg')
    await writeFile(filePath, VALID_JPEG)
    const photo = await new ProofPhotoService().storeUploadedPhoto(order, staff, PhotoKind.PICKUP, {
      tmpPath: filePath,
      size: VALID_JPEG.length,
    } as unknown as MultipartFile)

    const otherOrder = await Order.create({
      userId: otherCustomer.id,
      status: OrderStatus.PICKED_UP,
      requestKey: 'photo-route-2',
    })
    const url = `/foto-bukti/${photo.id}`

    // A guest, a guest who unlocked a different order and another customer all get the answer of a
    // photo that does not exist.
    const missing = await client.get('/foto-bukti/999999').accept('json')
    missing.assertStatus(404)
    const refusals = [
      await client.get(url).accept('json').redirects(0),
      await client
        .get(url)
        .accept('json')
        .withSession({ [UNLOCKED_ORDERS_SESSION_KEY]: [otherOrder.id] }),
      await client.get(url).accept('json').loginAs(otherCustomer),
    ]
    for (const refused of refusals) {
      refused.assertStatus(404)
      assert.equal(refused.body().message, missing.body().message)
    }

    const unlocked = await client
      .get(url)
      .withSession({ [UNLOCKED_ORDERS_SESSION_KEY]: [order.id] })
    unlocked.assertStatus(200)
    unlocked.assertHeader('content-type', 'image/jpeg')
    unlocked.assertHeader('cache-control', 'private, max-age=3600')

    // Owning customer, staff, and owner can view it.
    for (const viewer of [customer, staff, owner]) {
      const res = await client.get(`/foto-bukti/${photo.id}`).loginAs(viewer)
      res.assertStatus(200)
      res.assertHeader('content-type', 'image/jpeg')
    }

    // Pruned photo returns 404.
    await photo.merge({ prunedAt: DateTime.now() }).save()
    const prunedRes = await client.get(`/foto-bukti/${photo.id}`).loginAs(staff)
    prunedRes.assertStatus(404)
  })
})
