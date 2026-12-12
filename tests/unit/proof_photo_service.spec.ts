import { access, mkdir, rm, writeFile } from 'node:fs/promises'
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
import ProofPhotoService, { MAX_PROOF_PHOTO_BYTES } from '#services/proof_photo_service'
import { validationMessagesOf } from '../helpers/validation.js'

const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])
const VALID_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00])
const VALID_WEBP = Buffer.from('RIFF\x00\x00\x00\x00WEBPVP8 ', 'latin1')

function makeMultipartStub(tmpPath: string, size: number): MultipartFile {
  return {
    tmpPath,
    size,
  } as unknown as MultipartFile
}

test.group('ProofPhotoService (PHOTO-1, PHOTO-2)', (group) => {
  let tmpDir: string

  group.each.setup(async () => {
    await testUtils.db().seed()
    tmpDir = path.resolve('tmp/test-photo-inputs')
    await mkdir(tmpDir, { recursive: true })
    return testUtils.db().wrapInGlobalTransaction()
  })

  group.each.teardown(async () => {
    await rm(tmpDir, { recursive: true, force: true })
    await rm(new ProofPhotoService().storageRoot(), { recursive: true, force: true })
  })

  async function createOrderAndStaff() {
    const customer = await User.create({
      fullName: 'Pelanggan Foto',
      phone: '6281100000101',
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })
    const staff = await User.create({
      fullName: 'Staf Foto',
      phone: '6281100000102',
      password: 'password123',
      role: Role.STAFF,
      isActive: true,
    })
    const order = await Order.create({
      userId: customer.id,
      status: OrderStatus.COURIER_EN_ROUTE,
      pickupDate: DateTime.now(),
      pickupSlotId: null,
      pickupStartsAt: '09:00',
      pickupEndsAt: '12:00',
      note: null,
      requestKey: `photo-${Date.now()}`,
      tripStaffId: staff.id,
    })
    return { order, staff }
  }

  test('stores valid JPEG, PNG, and WebP outside public/', async ({ assert }) => {
    const service = new ProofPhotoService()
    const { order, staff } = await createOrderAndStaff()

    for (const [label, bytes, expectedMime] of [
      ['jpg', VALID_JPEG, 'image/jpeg'],
      ['png', VALID_PNG, 'image/png'],
      ['webp', VALID_WEBP, 'image/webp'],
    ] as const) {
      const filePath = path.join(tmpDir, `sample.${label}`)
      await writeFile(filePath, bytes)
      const photo = await service.storeUploadedPhoto(
        order,
        staff,
        PhotoKind.PICKUP,
        makeMultipartStub(filePath, bytes.length)
      )
      assert.equal(photo.mimeType, expectedMime)
      assert.equal(photo.sizeBytes, bytes.length)
      const fullPath = service.resolvePath(photo.diskPath)
      assert.isFalse(fullPath.includes(`${path.sep}public${path.sep}`))
    }
  })

  test('rejects files larger than 8 MB and spoofed non-image files (PHOTO-1)', async ({
    assert,
  }) => {
    const service = new ProofPhotoService()
    const { order, staff } = await createOrderAndStaff()

    const bigFile = path.join(tmpDir, 'huge.jpg')
    await writeFile(bigFile, VALID_JPEG)
    const sizeErrors = await validationMessagesOf(() =>
      service.storeUploadedPhoto(
        order,
        staff,
        PhotoKind.PICKUP,
        makeMultipartStub(bigFile, MAX_PROOF_PHOTO_BYTES + 1)
      )
    )
    assert.include(sizeErrors[0]?.message ?? '', '8 MB')

    const spoofedFile = path.join(tmpDir, 'spoof.jpg')
    await writeFile(spoofedFile, Buffer.from('not-an-image'))
    const formatErrors = await validationMessagesOf(() =>
      service.storeUploadedPhoto(order, staff, PhotoKind.PICKUP, makeMultipartStub(spoofedFile, 12))
    )
    assert.include(formatErrors[0]?.message ?? '', 'JPG, PNG, atau WebP')
  })

  test('rejects path traversal in resolvePath (PHOTO-2)', ({ assert }) => {
    const service = new ProofPhotoService()
    assert.throws(() => service.resolvePath('../../etc/passwd'), /tidak valid/i)
  })

  test('pruneOldPhotos deletes files older than 90 days, handles missing files, and is idempotent (PHOTO-3)', async ({
    assert,
  }) => {
    const service = new ProofPhotoService()
    const { order, staff } = await createOrderAndStaff()
    const fixedNow = DateTime.fromISO('2030-06-15T10:00:00', { zone: 'Asia/Jakarta' })

    async function makePhoto(name: string, createdAt: DateTime, createFile = true) {
      const filePath = path.join(tmpDir, name)
      await writeFile(filePath, VALID_JPEG)
      const photo = await service.storeUploadedPhoto(
        order,
        staff,
        PhotoKind.PICKUP,
        makeMultipartStub(filePath, VALID_JPEG.length)
      )
      photo.createdAt = createdAt
      await photo.save()
      if (!createFile) {
        await service.removeStoredFile(photo.diskPath)
      }
      return photo
    }

    const oldPhoto = await makePhoto('old.jpg', fixedNow.minus({ days: 91 }))
    const recentPhoto = await makePhoto('recent.jpg', fixedNow.minus({ days: 30 }))
    const boundaryPhoto = await makePhoto('boundary.jpg', fixedNow.minus({ days: 90 }))
    const alreadyPruned = await makePhoto('pruned.jpg', fixedNow.minus({ days: 120 }), false)
    alreadyPruned.prunedAt = fixedNow.minus({ days: 5 })
    await alreadyPruned.save()
    const missingFilePhoto = await makePhoto('missing.jpg', fixedNow.minus({ days: 100 }), false)

    const first = await service.pruneOldPhotos(fixedNow)
    assert.deepEqual(first, { pruned: 1, missing: 1 })

    // Old photo file deleted, record kept with prunedAt = fixedNow.
    await assert.rejects(() => access(service.resolvePath(oldPhoto.diskPath)))
    await oldPhoto.refresh()
    assert.equal(oldPhoto.prunedAt?.toMillis(), fixedNow.toMillis())

    // Missing file photo still gets prunedAt = fixedNow.
    await missingFilePhoto.refresh()
    assert.equal(missingFilePhoto.prunedAt?.toMillis(), fixedNow.toMillis())

    // Recent (30d) and boundary (exactly 90d) photos stay untouched on disk and in DB.
    await access(service.resolvePath(recentPhoto.diskPath))
    await recentPhoto.refresh()
    assert.isNull(recentPhoto.prunedAt)

    await access(service.resolvePath(boundaryPhoto.diskPath))
    await boundaryPhoto.refresh()
    assert.isNull(boundaryPhoto.prunedAt)

    // Already pruned photo keeps its original prunedAt.
    await alreadyPruned.refresh()
    assert.equal(alreadyPruned.prunedAt?.toMillis(), fixedNow.minus({ days: 5 }).toMillis())

    // Second run is idempotent: deletes nothing and changes nothing.
    const second = await service.pruneOldPhotos(fixedNow)
    assert.deepEqual(second, { pruned: 0, missing: 0 })
  })
})
