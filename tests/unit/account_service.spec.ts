import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import limiter from '@adonisjs/limiter/services/main'
import hash from '@adonisjs/core/services/hash'
import Order from '#models/order'
import User from '#models/user'
import ActivityLog from '#models/activity_log'
import CustomerAddress from '#models/customer_address'
import AccountService, {
  INACTIVE_ACCOUNT_MESSAGE,
  SIGN_IN_FAILED_MESSAGE,
  SIGN_IN_MAX_PHONE_FAILURES,
} from '#services/account_service'
import { ReturnMethod } from '#enums/return_method_enum'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { Role } from '#enums/role_enum'
import { validationMessagesOf } from '../helpers/validation.js'

const IP = '198.51.100.10'
const DEVICE = { sessionId: 'current-session' }

function createUser(phone: string, role: Role = Role.CUSTOMER, isActive = true) {
  return User.create({
    fullName: 'Rina Wulandari',
    phone,
    password: 'secretpassword',
    role,
    isActive,
  })
}

test.group('AccountService', (group) => {
  group.each.setup(async () => {
    await limiter.clear(['memory'])
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('verifies customer credentials for an active customer (ACC-3)', async ({ assert }) => {
    await createUser('6282111223344')
    const service = await app.container.make(AccountService)

    const user = await service.verifyCustomerCredentials(
      { phone: '6282111223344', password: 'secretpassword' },
      IP
    )

    assert.equal(user.phone, '6282111223344')
  })

  test('refuses a wrong password with the generic message (ACC-3)', async ({ assert }) => {
    await createUser('6282111223344')
    const service = await app.container.make(AccountService)

    const messages = await validationMessagesOf(() =>
      service.verifyCustomerCredentials({ phone: '6282111223344', password: 'wrongpassword' }, IP)
    )

    assert.deepEqual(messages[0], {
      field: 'phone',
      message: SIGN_IN_FAILED_MESSAGE,
      rule: 'credentials',
    })
  })

  test('refuses a deactivated staff account (ACC-3)', async ({ assert }) => {
    await createUser('6287812345670', Role.STAFF, false)
    const service = await app.container.make(AccountService)

    const messages = await validationMessagesOf(() =>
      service.verifyStaffCredentials({ phone: '6287812345670', password: 'secretpassword' }, IP)
    )

    assert.equal(messages[0].message, INACTIVE_ACCOUNT_MESSAGE)
  })

  test('points staff to the staff sign-in and customers to the customer sign-in', async ({
    assert,
  }) => {
    await createUser('6281387654321', Role.STAFF)
    await createUser('6282111223344', Role.CUSTOMER)
    const service = await app.container.make(AccountService)

    const staffAtCustomer = await validationMessagesOf(() =>
      service.verifyCustomerCredentials({ phone: '6281387654321', password: 'secretpassword' }, IP)
    )
    const customerAtStaff = await validationMessagesOf(() =>
      service.verifyStaffCredentials({ phone: '6282111223344', password: 'secretpassword' }, IP)
    )

    assert.equal(
      staffAtCustomer[0].message,
      'Akun staf dan pemilik silakan masuk melalui halaman masuk staf.'
    )
    assert.equal(
      customerAtStaff[0].message,
      'Akun pelanggan silakan masuk melalui halaman masuk pelanggan.'
    )
  })

  test('verifies staff and owner credentials (STAFF-1)', async ({ assert }) => {
    await createUser('6281312345678', Role.STAFF)
    await createUser('6281298765432', Role.ADMIN)
    const service = await app.container.make(AccountService)

    const staff = await service.verifyStaffCredentials(
      { phone: '6281312345678', password: 'secretpassword' },
      IP
    )
    const owner = await service.verifyStaffCredentials(
      { phone: '6281298765432', password: 'secretpassword' },
      IP
    )

    assert.equal(staff.role, Role.STAFF)
    assert.equal(owner.role, Role.ADMIN)
  })

  test('blocks a number after 5 wrong passwords, even with the right one (ACC-3)', async ({
    assert,
  }) => {
    await createUser('6282111223344')
    const service = await app.container.make(AccountService)

    for (let attempt = 0; attempt < SIGN_IN_MAX_PHONE_FAILURES; attempt++) {
      await validationMessagesOf(() =>
        service.verifyCustomerCredentials({ phone: '6282111223344', password: 'wrong' }, IP)
      )
    }

    const messages = await validationMessagesOf(() =>
      service.verifyCustomerCredentials({ phone: '6282111223344', password: 'secretpassword' }, IP)
    )
    assert.equal(messages[0].rule, 'throttle')
    assert.match(
      messages[0].message,
      /^Terlalu banyak percobaan masuk\. Coba lagi dalam \d+ menit\.$/
    )
  })

  test('a successful sign-in clears the number counter but not the IP counter (ACC-3)', async ({
    assert,
  }) => {
    await createUser('6282111223344')
    const service = await app.container.make(AccountService)

    for (let attempt = 0; attempt < SIGN_IN_MAX_PHONE_FAILURES - 1; attempt++) {
      await validationMessagesOf(() =>
        service.verifyCustomerCredentials({ phone: '6282111223344', password: 'wrong' }, IP)
      )
    }
    await service.verifyCustomerCredentials(
      { phone: '6282111223344', password: 'secretpassword' },
      IP
    )

    const phoneState = await limiter
      .use({ requests: 5, duration: '15 mins' })
      .get('sign_in_phone_6282111223344')
    const ipState = await limiter.use({ requests: 50, duration: '15 mins' }).get(`sign_in_ip_${IP}`)
    assert.isNull(phoneState)
    assert.equal(ipState?.consumed, SIGN_IN_MAX_PHONE_FAILURES - 1)
  })

  test('changePassword refuses a wrong current password and blocks after 5 failures (ACC-4)', async ({
    assert,
  }) => {
    const user = await createUser('6282111223344')
    const service = await app.container.make(AccountService)

    const wrong = await validationMessagesOf(() =>
      service.changePassword(user, 'wrong', 'newpassword123', DEVICE)
    )
    assert.deepEqual(wrong[0], {
      field: 'currentPassword',
      message: 'Kata sandi saat ini salah.',
      rule: 'credentials',
    })

    for (let attempt = 1; attempt < 5; attempt++) {
      await validationMessagesOf(() =>
        service.changePassword(user, 'wrong', 'newpassword123', DEVICE)
      )
    }
    const blocked = await validationMessagesOf(() =>
      service.changePassword(user, 'secretpassword', 'newpassword123', DEVICE)
    )
    assert.equal(blocked[0].rule, 'throttle')
    assert.match(blocked[0].message, /^Terlalu banyak percobaan\. Coba lagi dalam \d+ menit\.$/)
  })

  test('changePassword stores the new password (ACC-4)', async ({ assert }) => {
    const user = await createUser('6282111223344')
    const service = await app.container.make(AccountService)

    await service.changePassword(user, 'secretpassword', 'newpassword123', DEVICE)

    const verified = await User.verifyCredentials('6282111223344', 'newpassword123')
    assert.equal(verified.id, user.id)
  })

  test('signOutOtherDevices keeps only the current device remember-me token (ACC-4)', async ({
    assert,
  }) => {
    const user = await createUser('6282111223344')
    const current = await User.rememberMeTokens.create(user, '180d')
    await User.rememberMeTokens.create(user, '180d')
    const service = await app.container.make(AccountService)

    await service.signOutOtherDevices(user, {
      sessionId: 'current-session',
      rememberMeToken: current.value!.release(),
    })

    const remaining = await User.rememberMeTokens.all(user)
    assert.deepEqual(
      remaining.map((token) => String(token.identifier)),
      [String(current.identifier)]
    )
  })

  test('logStaffSignIn updates lastSeenAt and writes the activity log (STAFF-1)', async ({
    assert,
  }) => {
    const staff = await createUser('6281312345678', Role.STAFF)
    const service = await app.container.make(AccountService)

    await service.logStaffSignIn(staff)

    assert.isNotNull(staff.lastSeenAt)
    const log = await ActivityLog.query().where('userId', staff.id).firstOrFail()
    assert.equal(log.action, 'sign_in')
  })

  test('adminResetCustomerPassword generates temporary password, clears tokens, and logs activity', async ({
    assert,
  }) => {
    const owner = await createUser('6281200000001', Role.ADMIN)
    const customer = await createUser('6281299990001', Role.CUSTOMER)
    await User.rememberMeTokens.create(customer, '180d')
    const service = await app.container.make(AccountService)

    const { user, temporaryPassword } = await service.adminResetCustomerPassword(
      owner,
      customer.phone
    )

    assert.equal(user.id, customer.id)
    assert.lengthOf(temporaryPassword, 10)

    const verified = await User.verifyCredentials(customer.phone, temporaryPassword)
    assert.equal(verified.id, customer.id)

    const tokens = await User.rememberMeTokens.all(customer)
    assert.lengthOf(tokens, 0)

    const log = await ActivityLog.query()
      .where('userId', owner.id)
      .where('action', 'customer.password_reset')
      .firstOrFail()
    assert.isTrue(log.isSensitive)
  })

  test('verifyCustomerCredentials refuses inactive walk-in account and counts toward throttle (ACC-3)', async ({
    assert,
  }) => {
    await User.create({
      fullName: 'Tamu Walk-in',
      phone: '6281277779901',
      password: 'walkin-unshared-password',
      role: Role.CUSTOMER,
      isActive: false,
    })

    const service = await app.container.make(AccountService)
    for (let i = 0; i < SIGN_IN_MAX_PHONE_FAILURES; i++) {
      const messages = await validationMessagesOf(() =>
        service.verifyCustomerCredentials(
          { phone: '6281277779901', password: 'anypassword', rememberMe: false },
          '10.0.10.1'
        )
      )
      assert.equal(messages[0]?.message, SIGN_IN_FAILED_MESSAGE)
    }

    const throttledMessages = await validationMessagesOf(() =>
      service.verifyCustomerCredentials(
        { phone: '6281277779901', password: 'anypassword', rememberMe: false },
        '10.0.10.1'
      )
    )
    assert.match(throttledMessages[0]?.message ?? '', /Terlalu banyak percobaan masuk/)
  })

  test('adminResetCustomerPassword refuses passwordless walk-in account with Indonesian hint (D118)', async ({
    assert,
  }) => {
    const owner = await createUser('6281200000002', Role.ADMIN)
    await User.create({
      fullName: 'Tamu Belum Daftar',
      phone: '6281299990002',
      password: 'walkin-unshared-password',
      role: Role.CUSTOMER,
      isActive: false,
    })
    const service = await app.container.make(AccountService)

    const messages = await validationMessagesOf(() =>
      service.adminResetCustomerPassword(owner, '6281299990002')
    )
    assert.match(messages[0]?.message ?? '', /belum mendaftar/i)
  })

  test('createCustomer completes passwordless walk-in account (same id) or creates new user (GUEST-13)', async ({
    assert,
  }) => {
    const walkInUser = await User.create({
      fullName: 'Tamu Lama',
      phone: '6281277770001',
      password: 'walkin-unshared-password',
      role: Role.CUSTOMER,
      isActive: false,
    })
    const walkIn = await Order.create({
      userId: walkInUser.id,
      status: OrderStatus.IN_INSPECTION,
      source: OrderSource.WALK_IN,
      returnMethod: ReturnMethod.STORE,
      requestKey: 'guest13-link-1',
    })

    const service = await app.container.make(AccountService)
    const passwordHash = await hash.make('secretpassword')
    const completed = await service.createCustomer({
      name: 'Tamu Resmi',
      phone: '6281277770001',
      passwordHash,
    })

    assert.equal(completed.id, walkInUser.id)
    assert.equal(completed.fullName, 'Tamu Resmi')
    assert.isTrue(completed.isRegistered())
    const verified = await User.verifyCredentials('6281277770001', 'secretpassword')
    assert.equal(verified.id, walkInUser.id)

    await walkIn.refresh()
    assert.equal(walkIn.userId, completed.id)

    const fresh = await service.createCustomer({
      name: 'Pelanggan Baru',
      phone: '6281277770002',
      passwordHash: await hash.make('anothersecret'),
    })
    assert.notEqual(fresh.id, walkInUser.id)
    assert.isTrue(fresh.isRegistered())
  })

  test('changePhone moves passwordless walk-in orders and addresses and deletes walk-in account (CUST-13)', async ({
    assert,
  }) => {
    const customer = await createUser('6281277770010')
    await CustomerAddress.create({
      userId: customer.id,
      label: 'Rumah',
      recipientName: customer.fullName,
      recipientPhone: customer.phone,
      addressText: 'Jl. Dago No. 1',
      lat: -6.88,
      lng: 107.61,
      kecamatan: 'Coblong',
      city: 'Kota Bandung',
      isPrimary: true,
    })

    const walkInUser = await User.create({
      fullName: 'Tamu Ganti Nomor',
      phone: '6281277770011',
      password: 'walkin-unshared-password',
      role: Role.CUSTOMER,
      isActive: false,
    })
    const walkIn = await Order.create({
      userId: walkInUser.id,
      status: OrderStatus.COMPLETED,
      source: OrderSource.WALK_IN,
      returnMethod: ReturnMethod.STORE,
      requestKey: 'cust13-link-1',
    })
    const walkInAddress = await CustomerAddress.create({
      userId: walkInUser.id,
      label: 'Kantor',
      recipientName: walkInUser.fullName,
      recipientPhone: walkInUser.phone,
      addressText: 'Jl. Asia Afrika No. 1',
      lat: -6.92,
      lng: 107.61,
      kecamatan: 'Sumur Bandung',
      city: 'Kota Bandung',
      isPrimary: true,
    })

    const service = await app.container.make(AccountService)
    await db.transaction(async (trx) => {
      await service.changePhone(customer.id, '6281277770011', trx)
    })

    await walkIn.refresh()
    await walkInAddress.refresh()
    assert.equal(walkIn.userId, customer.id)
    assert.equal(walkInAddress.userId, customer.id)
    assert.isFalse(walkInAddress.isPrimary)
    assert.isNull(await User.find(walkInUser.id))
  })
})
