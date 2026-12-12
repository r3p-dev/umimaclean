import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { MultipartFile } from '@adonisjs/core/bodyparser'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import { OrderStatus } from '#enums/order_status_enum'
import { PhotoKind } from '#enums/photo_kind_enum'
import { Role } from '#enums/role_enum'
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

  test('serves proof photo only to owning customer, staff, and owner', async ({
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

    // Guest is redirected to login.
    const guestRes = await client.get(`/foto-bukti/${photo.id}`).redirects(0)
    guestRes.assertStatus(302)

    // Another customer is refused (403).
    const otherRes = await client.get(`/foto-bukti/${photo.id}`).loginAs(otherCustomer)
    otherRes.assertStatus(403)
    // Bouncer's English "Access denied" never reaches the user (NFR-6, D138).
    assert.notInclude(otherRes.text(), 'Access denied')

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
