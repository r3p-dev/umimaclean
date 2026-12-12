import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { MultipartFile } from '@adonisjs/core/bodyparser'
import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import env from '#start/env'
import testUtils from '@adonisjs/core/services/test_utils'
import limiter from '@adonisjs/limiter/services/main'
import { DateTime } from 'luxon'
import { BagSize } from '#enums/bag_size_enum'
import { ItemKind } from '#enums/item_kind_enum'
import { OrderAddressKind } from '#enums/order_address_kind_enum'
import { ReturnMethod } from '#enums/return_method_enum'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { PhotoKind } from '#enums/photo_kind_enum'
import { Role } from '#enums/role_enum'
import { ZONE } from '#helpers/opening_hours'
import CustomerAddress from '#models/customer_address'
import Order from '#models/order'
import OrderAddress from '#models/order_address'
import OrderEvent from '#models/order_event'
import OrderItem from '#models/order_item'
import OrderPhoto from '#models/order_photo'
import PickupSlot from '#models/pickup_slot'
import User from '#models/user'
import AreaService from '#services/area_service'
import OrderService, { SLOT_FULL_MESSAGE } from '#services/order_service'
import ProofPhotoService from '#services/proof_photo_service'
import WhatsAppService from '#services/whatsapp_service'
import type { OrderDraft } from '#validators/order_validator'
import { fakeWhatsApp } from '../helpers/fake_whatsapp_service.js'
import { validationMessagesOf } from '../helpers/validation.js'

// A fixed "now" far from today, so the dates never meet real orders: Monday 7 January 2030, 10.00.
// The customer can choose Tuesday 8 to Monday 14 January, except Sunday 13 (SLOT-1).
const NOW = DateTime.fromISO('2030-01-07T10:00', { zone: ZONE })
const TUESDAY = '2030-01-08'
// Coblong (Kota Bandung) is active in the seed; Cileunyi is not.
const COBLONG = { lat: -6.881768, lng: 107.61421 }
const CILEUNYI = { lat: -6.925479, lng: 107.742516 }

function createCustomer(phone: string, fullName = 'Rina Wulandari') {
  return User.create({
    fullName,
    phone,
    password: 'password123',
    role: Role.CUSTOMER,
    isActive: true,
  })
}

function createAddress(customer: User, label: string, point = COBLONG) {
  return CustomerAddress.create({
    userId: customer.id,
    label,
    recipientName: customer.fullName,
    recipientPhone: customer.phone,
    addressText: 'Jalan Dipatiukur No. 35, Lebakgede, Coblong',
    details: 'Pagar hitam',
    ...point,
    street: 'Jalan Dipatiukur',
    kelurahan: 'Lebakgede',
    kecamatan: point === COBLONG ? 'Coblong' : 'Cileunyi',
    city: point === COBLONG ? 'Kota Bandung' : 'Kabupaten Bandung',
    isPrimary: label === 'Rumah',
  })
}

function slotOn(weekday: number, startsAt = '09:00') {
  return PickupSlot.query().where('weekday', weekday).where('starts_at', startsAt).firstOrFail()
}

function draftFor(address: CustomerAddress, slot: PickupSlot, overrides: Partial<OrderDraft> = {}) {
  return {
    items: [
      { itemKind: ItemKind.SHOE, brand: 'Nike', type: 'Air Force 1', size: '42' },
      { itemKind: ItemKind.BAG, type: 'Ransel kanvas', size: BagSize.MEDIUM },
    ],
    pickupAddressId: address.id,
    deliveryAddressId: address.id,
    pickupDate: DateTime.fromISO(TUESDAY),
    pickupSlotId: slot.id,
    note: 'Telepon dulu',
    ...overrides,
  } satisfies OrderDraft
}

test.group(
  'OrderService.placeOnlineOrder (CUST-4, CUST-6, SLOT-1, SLOT-3, AREA-4, MSG-1.1)',
  (group) => {
    // Seeded inside the transaction, so the next unit files start from an empty database.
    group.each.setup(async () => {
      const rollback = await testUtils.db().wrapInGlobalTransaction()
      await testUtils.db().seed()
      fakeWhatsApp.clear()
      return rollback
    })

    test('an order starts at awaiting_pickup with its copies, items, first event and message', async ({
      assert,
    }) => {
      const service = await app.container.make(OrderService)
      const customer = await createCustomer('6281200000601')
      const home = await createAddress(customer, 'Rumah')
      const office = await createAddress(customer, 'Kantor')
      const slot = await slotOn(2)

      const order = await service.placeOnlineOrder(
        customer,
        draftFor(home, slot, { deliveryAddressId: office.id }),
        'key-1',
        NOW
      )

      assert.equal(order.status, OrderStatus.AWAITING_PICKUP)
      assert.equal(order.pickupDate?.toISODate(), TUESDAY)
      assert.deepEqual(
        [order.pickupSlotId, order.pickupStartsAt, order.pickupEndsAt],
        [slot.id, '09:00', '12:00']
      )
      assert.equal(order.note, 'Telepon dulu')
      const addresses = await OrderAddress.query()
        .where('order_id', order.id)
        .orderBy('kind', 'desc')
      assert.deepEqual(
        addresses.map((address) => [
          address.kind,
          address.label,
          address.addressText,
          address.kecamatan,
        ]),
        [
          [OrderAddressKind.PICKUP, 'Rumah', home.addressText, 'Coblong'],
          [OrderAddressKind.DELIVERY, 'Kantor', office.addressText, 'Coblong'],
        ]
      )
      const items = await OrderItem.query().where('order_id', order.id).orderBy('id')
      assert.deepEqual(
        items.map((item) => [item.itemKind, item.brand, item.type, item.size]),
        [
          [ItemKind.SHOE, 'Nike', 'Air Force 1', '42'],
          [ItemKind.BAG, null, 'Ransel kanvas', 'M'],
        ]
      )
      const events = await OrderEvent.query().where('order_id', order.id)
      assert.deepEqual(
        events.map((event) => [event.status, event.actorId]),
        [[OrderStatus.AWAITING_PICKUP, customer.id]]
      )
      assert.deepEqual(
        fakeWhatsApp
          .getDispatchedMessages(customer.phone)
          .map((message) => [message.kind, message.text]),
        [
          [
            'order_received',
            `Halo Rina Wulandari, pesanan ${order.number()} sudah kami terima. Penjemputan: Selasa, 8 Jan 2030, 09.00–12.00. Ikuti pesanan: ${env.get('APP_URL').replace(/\/$/, '')}/pesanan/${order.id}`,
          ],
        ]
      )
    })

    test('editing or deleting the saved address later never changes the order (CUST-4)', async ({
      assert,
    }) => {
      const service = await app.container.make(OrderService)
      const customer = await createCustomer('6281200000602')
      const home = await createAddress(customer, 'Rumah')
      const order = await service.placeOnlineOrder(
        customer,
        draftFor(home, await slotOn(2)),
        'key-1',
        NOW
      )

      await home.merge({ addressText: 'Alamat baru', recipientName: 'Orang lain' }).save()
      await home.delete()

      const copies = await OrderAddress.query().where('order_id', order.id)
      assert.lengthOf(copies, 2)
      for (const copy of copies) {
        assert.equal(copy.addressText, 'Jalan Dipatiukur No. 35, Lebakgede, Coblong')
        assert.equal(copy.recipientName, 'Rina Wulandari')
      }
    })

    test('a full slot is refused; a cancelled order frees its place, a skipped one keeps it (SLOT-3)', async ({
      assert,
    }) => {
      const service = await app.container.make(OrderService)
      const first = await createCustomer('6281200000603')
      const second = await createCustomer('6281200000604')
      const firstHome = await createAddress(first, 'Rumah')
      const secondHome = await createAddress(second, 'Rumah')
      const slot = await slotOn(2)
      await slot.merge({ capacity: 1 }).save()

      const taken = await service.placeOnlineOrder(first, draftFor(firstHome, slot), 'key-1', NOW)
      assert.deepEqual(
        await validationMessagesOf(() =>
          service.placeOnlineOrder(second, draftFor(secondHome, slot), 'key-2', NOW)
        ),
        [{ field: 'pickupSlotId', message: SLOT_FULL_MESSAGE, rule: 'slotFull' }]
      )

      // Back from courier_en_route after a skipped pickup: still holds the place (M5a decision 5).
      await taken.merge({ status: OrderStatus.AWAITING_PICKUP }).save()
      await assert.rejects(() =>
        service.placeOnlineOrder(second, draftFor(secondHome, slot), 'key-3', NOW)
      )

      await taken.merge({ status: OrderStatus.CANCELLED }).save()
      const placed = await service.placeOnlineOrder(
        second,
        draftFor(secondHome, slot),
        'key-4',
        NOW
      )
      assert.equal(placed.pickupSlotId, slot.id)
    })

    test('a date outside tomorrow to 7 days ahead, a Sunday, a switched-off slot or another weekday are refused (SLOT-1, SLOT-3)', async ({
      assert,
    }) => {
      const service = await app.container.make(OrderService)
      const customer = await createCustomer('6281200000605')
      const home = await createAddress(customer, 'Rumah')
      const tuesdaySlot = await slotOn(2)

      for (const date of ['2030-01-07', '2030-01-13', '2030-01-15']) {
        const messages = await validationMessagesOf(() =>
          service.placeOnlineOrder(
            customer,
            draftFor(home, tuesdaySlot, { pickupDate: DateTime.fromISO(date) }),
            `key-${date}`,
            NOW
          )
        )
        assert.equal(messages[0].field, 'pickupDate', date)
      }

      const wednesdaySlot = await slotOn(3)
      const otherDay = await validationMessagesOf(() =>
        service.placeOnlineOrder(customer, draftFor(home, wednesdaySlot), 'key-other-day', NOW)
      )
      assert.equal(otherDay[0].rule, 'slotUnavailable')

      await tuesdaySlot.merge({ isActive: false }).save()
      const switchedOff = await validationMessagesOf(() =>
        service.placeOnlineOrder(customer, draftFor(home, tuesdaySlot), 'key-off', NOW)
      )
      assert.equal(switchedOff[0].rule, 'slotUnavailable')
      assert.lengthOf(await Order.query().where('user_id', customer.id), 0)
    })

    test('a pickup or delivery address outside the active areas is refused (AREA-4)', async ({
      assert,
    }) => {
      const service = await app.container.make(OrderService)
      const customer = await createCustomer('6281200000606')
      const home = await createAddress(customer, 'Rumah')
      const away = await createAddress(customer, 'Kos', CILEUNYI)
      const slot = await slotOn(2)

      const pickup = await validationMessagesOf(() =>
        service.placeOnlineOrder(
          customer,
          draftFor(away, slot, { deliveryAddressId: home.id }),
          'key-1',
          NOW
        )
      )
      assert.deepEqual(pickup, [
        {
          field: 'pickupAddressId',
          message:
            'Alamat penjemputan "Kos" di luar area layanan. Ubah titiknya di Alamat atau pilih alamat lain.',
          rule: 'area.outside',
        },
      ])
      const delivery = await validationMessagesOf(() =>
        service.placeOnlineOrder(
          customer,
          draftFor(home, slot, { deliveryAddressId: away.id }),
          'key-2',
          NOW
        )
      )
      assert.equal(delivery[0].field, 'deliveryAddressId')
    })

    test("another customer's address is not found", async ({ assert }) => {
      const service = await app.container.make(OrderService)
      const customer = await createCustomer('6281200000607')
      const stranger = await createCustomer('6281200000608')
      const strangersHome = await createAddress(stranger, 'Rumah')
      const slot = await slotOn(2)

      await assert.rejects(
        () => service.placeOnlineOrder(customer, draftFor(strangersHome, slot), 'key-1', NOW),
        /Row not found/
      )
    })

    test('a double submit creates one order and one message (CUST-6)', async ({ assert }) => {
      const service = await app.container.make(OrderService)
      const customer = await createCustomer('6281200000609')
      const home = await createAddress(customer, 'Rumah')
      const draft = draftFor(home, await slotOn(2))

      const [first, second] = await Promise.all([
        service.placeOnlineOrder(customer, draft, 'same-key', NOW),
        service.placeOnlineOrder(customer, draft, 'same-key', NOW),
      ])
      const third = await service.placeOnlineOrder(customer, draft, 'same-key', NOW)

      assert.equal(second.id, first.id)
      assert.equal(third.id, first.id)
      assert.lengthOf(await Order.query().where('user_id', customer.id), 1)
      assert.lengthOf(fakeWhatsApp.getDispatchedMessages(customer.phone), 1)
    })

    test('a failing message is logged and the order stays (MSG-3)', async ({ assert, cleanup }) => {
      class BrokenWhatsApp extends WhatsAppService {
        override async sendMessage(): Promise<never> {
          throw new Error('Fonnte is down')
        }
      }
      app.container.swap(WhatsAppService, () => new BrokenWhatsApp())
      cleanup(() => app.container.swap(WhatsAppService, () => fakeWhatsApp))
      const service = await app.container.make(OrderService)
      const customer = await createCustomer('6281200000610')
      const home = await createAddress(customer, 'Rumah')

      const order = await service.placeOnlineOrder(
        customer,
        draftFor(home, await slotOn(2)),
        'key-1',
        NOW
      )

      const saved = await Order.findOrFail(order.id)
      assert.equal(saved.status, OrderStatus.AWAITING_PICKUP)
    })
  }
)

// Outside the global transaction: two transactions must really run at once. The rows it creates are
// deleted afterwards.
test.group('OrderService.placeOnlineOrder under concurrency (SLOT-3)', (group) => {
  let slot: PickupSlot
  let customers: User[] = []

  group.each.setup(async () => {
    app.container.swap(AreaService, () => {
      const coveredEverywhere = new AreaService()
      coveredEverywhere.checkCoverage = async () => ({ isCovered: true, district: null })
      return coveredEverywhere
    })
    slot = await PickupSlot.create({
      weekday: 2,
      startsAt: '19:00',
      endsAt: '20:00',
      capacity: 1,
      isActive: true,
    })
    customers = [
      await createCustomer('6281200000691', 'Pelanggan Satu'),
      await createCustomer('6281200000692', 'Pelanggan Dua'),
    ]
    return async () => {
      app.container.restore(AreaService)
      await Order.query().where('pickup_slot_id', slot.id).delete()
      await slot.delete()
      for (const customer of customers) {
        await customer.delete()
      }
    }
  })

  test('two customers taking the last place at once make one order', async ({ assert }) => {
    const service = await app.container.make(OrderService)
    const drafts = await Promise.all(
      customers.map(async (customer) => draftFor(await createAddress(customer, 'Rumah'), slot))
    )

    const results = await Promise.allSettled(
      customers.map((customer, index) =>
        service.placeOnlineOrder(customer, drafts[index], `race-${index}`, NOW)
      )
    )

    assert.deepEqual(results.map((result) => result.status).sort(), ['fulfilled', 'rejected'])
    const refused = results.find((result) => result.status === 'rejected')
    assert.deepEqual((refused as PromiseRejectedResult).reason.messages, [
      { field: 'pickupSlotId', message: SLOT_FULL_MESSAGE, rule: 'slotFull' },
    ])
    assert.lengthOf(await Order.query().where('pickup_slot_id', slot.id), 1)
  })
})

test.group('OrderService.cancelOrderByCustomer (CUST-8)', (group) => {
  group.each.setup(async () => {
    await testUtils.db().seed()
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('cancels awaiting_pickup, frees slot place, and sends no WhatsApp message', async ({
    assert,
  }) => {
    fakeWhatsApp.clear()
    const customer = await createCustomer('6281200000693')
    const address = await createAddress(customer, 'Rumah')
    const slot = await slotOn(2)
    const service = await app.container.make(OrderService)

    const order = await service.placeOnlineOrder(
      customer,
      draftFor(address, slot),
      'cancel-unit-1',
      NOW
    )
    fakeWhatsApp.clear()

    await service.cancelOrderByCustomer(customer, order.id, 'Jadwal berubah')
    await order.refresh()
    assert.equal(order.status, OrderStatus.CANCELLED)
    assert.lengthOf(fakeWhatsApp.getDispatchedMessages(), 0)

    const events = await OrderEvent.query().where('order_id', order.id).orderBy('id', 'asc')
    assert.equal(events.at(-1)?.status, OrderStatus.CANCELLED)
    assert.equal(events.at(-1)?.note, 'Jadwal berubah')
  })

  test('refuses non-owner (403) and statuses other than awaiting_pickup (409)', async ({
    assert,
  }) => {
    const owner = await createCustomer('6281200000694')
    const other = await createCustomer('6281200000695')
    const slot = await slotOn(2)
    const order = await Order.create({
      userId: owner.id,
      status: OrderStatus.COURIER_EN_ROUTE,
      pickupDate: DateTime.fromISO(TUESDAY, { zone: ZONE }),
      pickupSlotId: slot.id,
      pickupStartsAt: slot.startsAt,
      pickupEndsAt: slot.endsAt,
      requestKey: 'cancel-unit-2',
    })
    const service = await app.container.make(OrderService)

    await assert.rejects(
      () => service.cancelOrderByCustomer(other, order.id, 'Coba batal'),
      /Akses ditolak/
    )
    await assert.rejects(
      () => service.cancelOrderByCustomer(owner, order.id, 'Coba batal'),
      /sebelum kurir berangkat/
    )
  })
})

test.group('OrderService.verifyUnlockDigits (GUEST-4, GUEST-5)', (group) => {
  group.each.setup(async () => {
    await testUtils.db().seed()
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('unlocks with matching 4 digits and gives identical error for wrong digits or missing order', async ({
    assert,
  }) => {
    const customer = await createCustomer('6281200004321')
    const slot = await slotOn(2)
    const order = await Order.create({
      userId: customer.id,
      status: OrderStatus.AWAITING_PICKUP,
      pickupDate: DateTime.fromISO(TUESDAY, { zone: ZONE }),
      pickupSlotId: slot.id,
      pickupStartsAt: slot.startsAt,
      pickupEndsAt: slot.endsAt,
      requestKey: 'unlock-unit-1',
    })
    const service = await app.container.make(OrderService)

    const unlocked = await service.verifyUnlockDigits(order.id, '4321', '10.10.0.1')
    assert.equal(unlocked.id, order.id)

    const wrongMessages = await validationMessagesOf(() =>
      service.verifyUnlockDigits(order.id, '0000', '10.10.0.2')
    )
    const missingMessages = await validationMessagesOf(() =>
      service.verifyUnlockDigits(999999, '0000', '10.10.0.3')
    )
    assert.deepEqual(wrongMessages, missingMessages)
  })

  test('rate limits 5 wrong tries per 15 minutes per IP and per order (GUEST-5)', async ({
    assert,
  }) => {
    const customer = await createCustomer('6281200009876')
    const slot = await slotOn(2)
    const order = await Order.create({
      userId: customer.id,
      status: OrderStatus.AWAITING_PICKUP,
      pickupDate: DateTime.fromISO(TUESDAY, { zone: ZONE }),
      pickupSlotId: slot.id,
      pickupStartsAt: slot.startsAt,
      pickupEndsAt: slot.endsAt,
      requestKey: 'unlock-unit-2',
    })
    const otherOrder = await Order.create({
      userId: customer.id,
      status: OrderStatus.AWAITING_PICKUP,
      pickupDate: DateTime.fromISO(TUESDAY, { zone: ZONE }),
      pickupSlotId: slot.id,
      pickupStartsAt: slot.startsAt,
      pickupEndsAt: slot.endsAt,
      requestKey: 'unlock-unit-3',
    })
    const service = await app.container.make(OrderService)

    // 5 wrong tries from one IP on different orders blocks that IP on the 6th try.
    for (let i = 0; i < 5; i += 1) {
      await assert.rejects(() =>
        service.verifyUnlockDigits(order.id + i + 1000, '0000', '10.20.0.1')
      )
    }
    const ipBlocked = await validationMessagesOf(() =>
      service.verifyUnlockDigits(otherOrder.id, '9876', '10.20.0.1')
    )
    assert.match(ipBlocked[0].message, /Terlalu banyak percobaan/)

    // 5 wrong tries on one order from different IPs blocks that order on the 6th try.
    for (let i = 0; i < 5; i += 1) {
      await assert.rejects(() => service.verifyUnlockDigits(order.id, '0000', `10.21.0.${i + 1}`))
    }
    const orderBlocked = await validationMessagesOf(() =>
      service.verifyUnlockDigits(order.id, '9876', '10.21.0.99')
    )
    assert.match(orderBlocked[0].message, /Terlalu banyak percobaan/)
  })

  test('one order is blocked after 20 wrong tries in 24 hours, even across 15-minute windows (GUEST-5)', async ({
    assert,
  }) => {
    const customer = await createCustomer('6281200009877')
    const slot = await slotOn(2)
    const order = await Order.create({
      userId: customer.id,
      status: OrderStatus.AWAITING_PICKUP,
      pickupDate: DateTime.fromISO(TUESDAY, { zone: ZONE }),
      pickupSlotId: slot.id,
      pickupStartsAt: slot.startsAt,
      pickupEndsAt: slot.endsAt,
      requestKey: 'unlock-unit-24h',
    })
    const service = await app.container.make(OrderService)
    const window15m = limiter.use({ requests: 5, duration: '15 mins' })

    for (let attempt = 1; attempt <= 20; attempt += 1) {
      await assert.rejects(() => service.verifyUnlockDigits(order.id, '0000', `10.30.0.${attempt}`))
      // Stand in for the 15-minute window passing; only the 24-hour count remains.
      await window15m.delete(`unlock_order_15m_${order.id}`)
    }

    const blocked = await validationMessagesOf(() =>
      service.verifyUnlockDigits(order.id, '9877', '10.30.0.99')
    )
    assert.match(blocked[0].message, /Terlalu banyak percobaan/)
  })
})

const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])

test.group('OrderService walk-in orders (STAFF-12, STAFF-13, GUEST-7, GUEST-4)', (group) => {
  let tmpDir: string

  group.each.setup(async () => {
    await testUtils.db().seed()
    fakeWhatsApp.clear()
    app.container.swap(WhatsAppService, () => fakeWhatsApp)
    tmpDir = path.resolve('tmp/test-walkin-photos')
    await mkdir(tmpDir, { recursive: true })
    return testUtils.db().wrapInGlobalTransaction()
  })

  group.each.teardown(async () => {
    app.container.swap(WhatsAppService, () => fakeWhatsApp)
    await rm(tmpDir, { recursive: true, force: true })
    await rm(new ProofPhotoService().storageRoot(), { recursive: true, force: true })
  })

  async function makePhotoStub(name = 'intake.jpg'): Promise<MultipartFile> {
    const filePath = path.join(tmpDir, name)
    await writeFile(filePath, VALID_JPEG)
    return { tmpPath: filePath, size: VALID_JPEG.length } as unknown as MultipartFile
  }

  test('creates unlinked walk-in at in_inspection with typed delivery address, intake photos, and no message', async ({
    assert,
  }) => {
    const staff = await User.create({
      fullName: 'Staf Konter',
      phone: '6281300009001',
      password: 'password123',
      role: Role.STAFF,
      isActive: true,
    })
    const service = await app.container.make(OrderService)

    const { order, created } = await service.placeWalkInOrder(staff, {
      phone: '081234569001',
      name: 'Budi Walkin',
      shoeCount: 2,
      bagCount: 1,
      helmetCount: 1,
      returnMethod: ReturnMethod.DELIVERY,
      deliveryAddress: {
        addressText: 'Jl. Dago No. 10',
        details: 'Pagar hitam',
        lat: COBLONG.lat,
        lng: COBLONG.lng,
      },
      note: 'Hati-hati sol',
      photos: [await makePhotoStub('1.jpg'), await makePhotoStub('2.jpg')],
      requestKey: 'walkin-unit-1',
    })

    assert.isTrue(created)
    const walkInUser = await User.findOrFail(order.userId)
    assert.equal(walkInUser.fullName, 'Budi Walkin')
    assert.equal(walkInUser.phone, '6281234569001')
    assert.isFalse(walkInUser.isActive)
    assert.isNotEmpty(walkInUser.password)
    assert.isFalse(walkInUser.isRegistered())
    assert.equal(order.status, OrderStatus.IN_INSPECTION)
    assert.equal(order.source, OrderSource.WALK_IN)
    assert.equal(order.returnMethod, ReturnMethod.DELIVERY)
    assert.isNull(order.pickupDate)
    assert.isNull(order.pickupStartsAt)
    assert.isNull(order.pickupEndsAt)

    // Typed delivery address stays only on order_addresses, never saved to customer_addresses.
    assert.isNull(await CustomerAddress.query().where('user_id', walkInUser.id).first())

    const items = await OrderItem.query().where('order_id', order.id).orderBy('id', 'asc')
    assert.lengthOf(items, 4)
    assert.deepEqual(
      items.map((i) => `${i.itemKind}:${i.type}`),
      ['shoe:Sepatu', 'shoe:Sepatu', 'bag:Tas', 'helmet:Helm']
    )

    const delivery = await OrderAddress.query()
      .where('order_id', order.id)
      .where('kind', OrderAddressKind.DELIVERY)
      .firstOrFail()
    assert.equal(delivery.label, 'Alamat antar')
    assert.equal(delivery.recipientName, 'Budi Walkin')
    assert.equal(delivery.recipientPhone, '6281234569001')
    assert.equal(delivery.kecamatan, 'Coblong')

    const photos = await OrderPhoto.query().where('order_id', order.id)
    assert.lengthOf(photos, 2)
    assert.isTrue(photos.every((p) => p.kind === PhotoKind.INTAKE))

    // STAFF-13: no WhatsApp message sent yet.
    assert.lengthOf(fakeWhatsApp.getDispatchedMessages(), 0)

    // GUEST-4: 4-digit unlock works using guestPhone.
    const unlocked = await service.verifyUnlockDigits(order.id, '9001', '10.30.0.1')
    assert.equal(unlocked.id, order.id)

    // Idempotent on repeat requestKey.
    const repeat = await service.placeWalkInOrder(staff, {
      phone: '081234569001',
      name: 'Budi Walkin',
      shoeCount: 2,
      bagCount: 1,
      helmetCount: 1,
      returnMethod: ReturnMethod.STORE,
      photos: [await makePhotoStub('3.jpg')],
      requestKey: 'walkin-unit-1',
    })
    assert.isFalse(repeat.created)
    assert.equal(repeat.order.id, order.id)

    // Repeat phone reuses the same passwordless user.
    const second = await service.placeWalkInOrder(staff, {
      phone: '081234569001',
      shoeCount: 1,
      bagCount: 0,
      helmetCount: 0,
      returnMethod: ReturnMethod.STORE,
      photos: [await makePhotoStub('4.jpg')],
      requestKey: 'walkin-unit-2',
    })
    assert.isTrue(second.created)
    assert.equal(second.order.userId, walkInUser.id)
  })

  test('links walk-in to existing customer account and lookupWalkInCustomerByPhone returns primary address (GUEST-7)', async ({
    assert,
  }) => {
    const staff = await User.create({
      fullName: 'Staf Konter',
      phone: '6281300009002',
      password: 'password123',
      role: Role.STAFF,
      isActive: true,
    })
    const customer = await createCustomer('6281200009002', 'Siti Pelanggan')
    const primary = await createAddress(customer, 'Rumah')
    const service = await app.container.make(OrderService)

    const lookup = await service.lookupWalkInCustomerByPhone('081200009002')
    assert.isTrue(lookup.found)
    if (lookup.found) {
      assert.equal(lookup.name, 'Siti Pelanggan')
      assert.equal(lookup.primaryAddress?.id, primary.id)
    }

    const { order } = await service.placeWalkInOrder(staff, {
      phone: '081200009002',
      shoeCount: 1,
      bagCount: 0,
      helmetCount: 0,
      returnMethod: ReturnMethod.STORE,
      photos: [await makePhotoStub('linked.jpg')],
      requestKey: 'walkin-unit-linked',
    })

    assert.equal(order.userId, customer.id)
  })
})
