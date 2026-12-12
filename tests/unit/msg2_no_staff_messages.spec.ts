import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import { ItemKind } from '#enums/item_kind_enum'
import { OrderItemPhase } from '#enums/order_item_phase_enum'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { ReturnMethod } from '#enums/return_method_enum'
import { Role } from '#enums/role_enum'
import { ServiceType } from '#enums/service_type_enum'
import { ZONE } from '#helpers/opening_hours'
import CustomerAddress from '#models/customer_address'
import Order from '#models/order'
import OrderAddress from '#models/order_address'
import OrderItem from '#models/order_item'
import PickupSlot from '#models/pickup_slot'
import Service from '#models/service'
import User from '#models/user'
import OrderService from '#services/order_service'
import OtpService from '#services/otp_service'
import PaymentService from '#services/payment_service'
import TripService from '#services/trip_service'
import WorkshopService from '#services/workshop_service'
import { fakeWhatsApp } from '../helpers/fake_whatsapp_service.js'

test.group('MSG-2: no WhatsApp messages ever go to staff or owner', (group) => {
  group.each.setup(async () => {
    await testUtils.db().seed()
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('all message kinds send only to customer phones, never to staff or owner phones', async ({
    assert,
  }) => {
    fakeWhatsApp.clear()

    const ownerPhone = '6281100000901'
    const staffPhone = '6281300000902'
    const customerPhone = '6281200000903'

    await User.create({
      fullName: 'Pemilik Toko',
      phone: ownerPhone,
      password: 'password123',
      role: Role.ADMIN,
      isActive: true,
    })
    const staff = await User.create({
      fullName: 'Staf Kurir',
      phone: staffPhone,
      password: 'password123',
      role: Role.STAFF,
      isActive: true,
    })
    const customer = await User.create({
      fullName: 'Pelanggan Utama',
      phone: customerPhone,
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })

    const service = await Service.create({
      name: 'Cuci Reguler MSG2',
      type: ServiceType.MAIN,
      itemKinds: [ItemKind.SHOE],
      price: 60_000,
      isStartingFrom: false,
      estimatedDays: 3,
      description: 'Reguler',
      isActive: true,
      displayOrder: 1,
    })

    // 1. otp (startPasswordReset on customer phone)
    const otpService = await app.container.make(OtpService)
    const fakeSession = {
      put: () => {},
      get: () => null,
      forget: () => {},
    } as unknown as Parameters<OtpService['startPasswordReset']>[0]
    await otpService.startPasswordReset(fakeSession, customerPhone, '127.0.0.1')

    // 2. order_received (online) — skip Sunday if tomorrow falls on a closed day
    const nextDay = DateTime.now().setZone(ZONE).plus({ days: 1 })
    const tomorrow = nextDay.weekday === 7 ? nextDay.plus({ days: 1 }) : nextDay
    const slot = await PickupSlot.create({
      weekday: tomorrow.weekday,
      startsAt: '09:00',
      endsAt: '12:00',
      capacity: 10,
      isActive: true,
    })
    const pickupAddress = await CustomerAddress.create({
      userId: customer.id,
      label: 'Rumah',
      recipientName: customer.fullName,
      recipientPhone: customerPhone,
      addressText: 'Jl. Margacinta No. 132',
      kecamatan: 'Buahbatu',
      city: 'Kota Bandung',
      lat: -6.955556,
      lng: 107.653942,
      isPrimary: true,
    })

    const orderService = await app.container.make(OrderService)
    const onlineOrder = await orderService.placeOnlineOrder(
      customer,
      {
        items: [{ itemKind: ItemKind.SHOE, type: 'Sneakers', size: '42', brand: 'Nike' }],
        pickupAddressId: pickupAddress.id,
        deliveryAddressId: pickupAddress.id,
        pickupDate: tomorrow,
        pickupSlotId: slot.id,
      },
      'msg2-online-order'
    )

    // 3. courier_en_route
    const tripService = await app.container.make(TripService)
    await tripService.startTrip(staff, 'pickup', onlineOrder.id)

    // Move order to in_inspection for bill message
    await Order.query().where('id', onlineOrder.id).update({
      status: OrderStatus.IN_INSPECTION,
      tripStaffId: null,
      tripArrivedAt: null,
    })

    // 4. bill
    const workshopService = await app.container.make(WorkshopService)
    await workshopService.saveInspection(
      onlineOrder.id,
      {
        items: [
          {
            itemKind: ItemKind.SHOE,
            name: 'Sneakers',
            size: '42',
            mainServiceId: service.id,
            mainChargedPrice: service.price,
            addons: [],
          },
        ],
      },
      staff
    )

    // 5. payment_reminder
    const paymentService = await app.container.make(PaymentService)
    const dueAt = DateTime.now().setZone(ZONE).set({ hour: 12, minute: 0 })
    await Order.query()
      .where('id', onlineOrder.id)
      .update({ createdAt: dueAt.minus({ hours: 25 }).toJSDate() })
    await Order.query()
      .where('id', onlineOrder.id)
      .firstOrFail()
      .then(async (o) => {
        const bill = await o.related('bills').query().whereNull('replacedAt').firstOrFail()
        bill.createdAt = dueAt.minus({ hours: 25 })
        await bill.save()
      })
    await paymentService.sendDuePaymentReminders(dueAt)

    // 6. order_received (walk-in cash)
    const walkInOrder = await Order.create({
      userId: customer.id,
      source: OrderSource.WALK_IN,
      status: OrderStatus.IN_INSPECTION,
      returnMethod: ReturnMethod.STORE,
      requestKey: 'msg2-walkin-order',
    })
    await OrderAddress.create({
      orderId: walkInOrder.id,
      kind: 'delivery',
      label: 'Toko',
      recipientName: customer.fullName,
      recipientPhone: customerPhone,
      addressText: 'Ambil di toko',
      kecamatan: 'Buahbatu',
      city: 'Kota Bandung',
      lat: -6.955556,
      lng: 107.653942,
    })
    await OrderItem.create({
      orderId: walkInOrder.id,
      phase: OrderItemPhase.DECLARED,
      itemKind: ItemKind.SHOE,
      type: 'Sepatu',
      size: '42',
    })
    await workshopService.saveInspection(
      walkInOrder.id,
      {
        items: [
          {
            itemKind: ItemKind.SHOE,
            name: 'Sepatu',
            size: '42',
            mainServiceId: service.id,
            mainChargedPrice: service.price,
            addons: [],
          },
        ],
      },
      staff
    )
    await paymentService.recordCashPayment(walkInOrder.id, service.price, staff)

    const dispatched = fakeWhatsApp.getDispatchedMessages()
    const kindsSeen = new Set(dispatched.map((m) => m.kind))
    assert.isTrue(kindsSeen.has('otp'))
    assert.isTrue(kindsSeen.has('order_received'))
    assert.isTrue(kindsSeen.has('courier_en_route'))
    assert.isTrue(kindsSeen.has('bill'))
    assert.isTrue(kindsSeen.has('payment_reminder'))

    const staffAndOwnerPhones = new Set([ownerPhone, staffPhone])
    for (const sent of dispatched) {
      assert.isFalse(
        staffAndOwnerPhones.has(sent.phone),
        `Expected no WhatsApp message to staff/owner phone ${sent.phone}, got kind=${sent.kind}`
      )
      assert.equal(sent.phone, customerPhone)
    }
  })
})
