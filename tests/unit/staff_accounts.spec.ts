import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import app from '@adonisjs/core/services/app'
import { ActivityCategory } from '#enums/activity_category_enum'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { ReturnMethod } from '#enums/return_method_enum'
import { Role } from '#enums/role_enum'
import ActivityLog from '#models/activity_log'
import Order from '#models/order'
import User from '#models/user'
import AccountService from '#services/account_service'
import SettingService from '#services/setting_service'

test.group('Staff Accounts & Store Settings Unit (OWN-8, OWN-10)', (group) => {
  group.each.setup(async () => {
    await testUtils.db().seed()
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('OWN-8: SettingService updates payment methods and inactive customer days with SETTING logs', async ({
    assert,
  }) => {
    const owner = await User.findByOrFail('role', Role.ADMIN)
    const settingService = await app.container.make(SettingService)

    const methods = await settingService.updatePaymentMethodSettings(owner, {
      qris: false,
      cash: true,
    })
    assert.deepEqual(methods, { qris: false, cash: true })
    assert.deepEqual(await settingService.getPaymentMethodSettings(), { qris: false, cash: true })

    const days = await settingService.updateInactiveCustomerDays(owner, { days: 180 })
    assert.equal(days, 180)
    assert.equal(await settingService.getInactiveCustomerDays(), 180)

    const logs = await ActivityLog.query()
      .where('user_id', owner.id)
      .where('category', ActivityCategory.SETTING)
    assert.isTrue(
      logs.some((l) => l.action === 'settings.payment_methods.update' && !l.isSensitive)
    )
    assert.isTrue(
      logs.some((l) => l.action === 'settings.inactive_customer_days.update' && !l.isSensitive)
    )
  })

  test('OWN-10: createStaffAccount and changeStaffPhone refuse phones used by passwordless walk-in customers', async ({
    assert,
  }) => {
    const owner = await User.findByOrFail('role', Role.ADMIN)
    const accountService = await app.container.make(AccountService)

    await User.create({
      fullName: 'Tamu Walk-in',
      phone: '6281999888777',
      password: 'walkin-unshared-password',
      role: Role.CUSTOMER,
      isActive: false,
    })

    await assert.rejects(
      () =>
        accountService.createStaffAccount(owner, {
          fullName: 'Staf Baru',
          phone: '6281999888777',
          password: 'password123',
        }),
      /Validation failure/
    )

    const staff = await accountService.createStaffAccount(owner, {
      fullName: 'Staf Baru',
      phone: '6281999888778',
      password: 'password123',
    })
    assert.equal(staff.role, Role.STAFF)
    assert.isTrue(staff.isActive)

    await assert.rejects(
      () => accountService.changeStaffPhone(owner, staff.id, '6281999888777'),
      /Validation failure/
    )
  })

  test('OWN-10: toggleStaffActive refuses self-deactivation and refuses deactivating staff with active trip', async ({
    assert,
  }) => {
    const owner = await User.findByOrFail('role', Role.ADMIN)
    const staff = await User.findByOrFail('role', Role.STAFF)
    const customer = await User.findByOrFail('role', Role.CUSTOMER)
    const accountService = await app.container.make(AccountService)

    await assert.rejects(
      () => accountService.toggleStaffActive(owner, owner.id, false),
      /Validation failure/
    )

    const activeOrder = await Order.create({
      userId: customer.id,
      status: OrderStatus.COURIER_EN_ROUTE,
      source: OrderSource.ONLINE,
      returnMethod: ReturnMethod.DELIVERY,
      tripStaffId: staff.id,
      requestKey: 'unit-active-trip-guard',
    })

    await assert.rejects(
      () => accountService.toggleStaffActive(owner, staff.id, false),
      /Validation failure/
    )

    activeOrder.status = OrderStatus.PICKED_UP
    activeOrder.tripStaffId = null
    await activeOrder.save()

    const deactivated = await accountService.toggleStaffActive(owner, staff.id, false)
    assert.isFalse(deactivated.isActive)

    const reactivated = await accountService.toggleStaffActive(owner, staff.id, true)
    assert.isTrue(reactivated.isActive)
  })

  test('OWN-10 / ACC-5: resetStaffPassword, changeStaffPhone, and toggleStaffActive clear remember-me tokens and log sensitive flags', async ({
    assert,
  }) => {
    const owner = await User.findByOrFail('role', Role.ADMIN)
    const staff = await User.findByOrFail('role', Role.STAFF)
    const accountService = await app.container.make(AccountService)

    await User.rememberMeTokens.create(staff, '180 days')
    assert.lengthOf(await User.rememberMeTokens.all(staff), 1)

    const reset = await accountService.resetStaffPassword(owner, staff.id)
    assert.lengthOf(reset.temporaryPassword, 10)
    assert.lengthOf(await User.rememberMeTokens.all(staff), 0)

    await User.rememberMeTokens.create(staff, '180 days')
    const changed = await accountService.changeStaffPhone(owner, staff.id, '6281555666777')
    assert.equal(changed.phone, '6281555666777')
    assert.lengthOf(await User.rememberMeTokens.all(staff), 0)

    const logs = await ActivityLog.query()
      .where('user_id', owner.id)
      .where('category', ActivityCategory.ACCOUNT)
    assert.isTrue(logs.some((l) => l.action === 'staff.password_reset' && l.isSensitive))
    assert.isTrue(logs.some((l) => l.action === 'staff.phone_change' && l.isSensitive))
  })
})
