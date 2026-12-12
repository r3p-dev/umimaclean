import { AxeBuilder } from '@axe-core/playwright'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { PhotoKind } from '#enums/photo_kind_enum'
import { Role } from '#enums/role_enum'
import { ZONE } from '#helpers/opening_hours'
import { normalizePhone } from '#helpers/phone'
import Order from '#models/order'
import OrderPhoto from '#models/order_photo'
import PickupSlot from '#models/pickup_slot'
import User from '#models/user'
import { saveScreenshot, saveScreenshotLog } from '../helpers/screenshots.js'

const VIEWPORTS = [
  { name: '360', width: 360, height: 780 },
  { name: '1440', width: 1440, height: 900 },
] as const

async function axeViolations(page: ConstructorParameters<typeof AxeBuilder>[0]['page']) {
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  return axe.violations.map(
    (violation) => `${violation.id}: ${violation.nodes.map((node) => node.target).join(' | ')}`
  )
}

test.group('Pruned proof photo placeholder (PHOTO-3)', (group) => {
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())

  test('owner order detail shows 90-day placeholder for pruned photo and passes axe', async ({
    assert,
    browserContext,
    visit,
  }) => {
    const owner = await User.create({
      fullName: 'Pemilik Prune',
      phone: normalizePhone('081299770001'),
      password: 'password123',
      role: Role.ADMIN,
      isActive: true,
    })
    const customer = await User.create({
      fullName: 'Pelanggan Prune',
      phone: normalizePhone('082199770002'),
      password: 'password123',
      role: Role.CUSTOMER,
      isActive: true,
    })
    const slot = await PickupSlot.create({
      weekday: 1,
      startsAt: '09:00',
      endsAt: '12:00',
      capacity: 6,
      isActive: true,
    })
    const order = await Order.create({
      userId: customer.id,
      source: OrderSource.ONLINE,
      status: OrderStatus.COMPLETED,
      pickupDate: DateTime.now().setZone(ZONE).minus({ days: 95 }),
      pickupSlotId: slot.id,
      pickupStartsAt: slot.startsAt,
      pickupEndsAt: slot.endsAt,
      requestKey: `prune-placeholder-${Date.now()}`,
    })
    await OrderPhoto.create({
      orderId: order.id,
      uploadedById: owner.id,
      kind: PhotoKind.PICKUP,
      diskPath: `orders/${order.id}/pruned-pickup.jpg`,
      mimeType: 'image/jpeg',
      sizeBytes: 1024,
      createdAt: DateTime.now().minus({ days: 95 }),
      prunedAt: DateTime.now().minus({ days: 1 }),
    })

    await browserContext.loginAs(owner)
    const page = await visit(`/admin/pesanan/${order.id}`)
    await page.getByText(/Foto dihapus otomatis setelah 90 hari/).waitFor()

    const logLines: string[] = []
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.waitForTimeout(150)
      const violations = await axeViolations(page)
      assert.deepEqual(violations, [], `axe violations at ${vp.name}px`)

      const hasOverflow = await page.evaluate<boolean>(
        'document.documentElement.scrollWidth > window.innerWidth'
      )
      assert.isFalse(hasOverflow, `horizontal overflow at ${vp.name}px`)

      const saved = await saveScreenshot(page, `pruned-photo-${vp.name}.png`)
      logLines.push(`pruned-photo-${vp.name}.png (${vp.width}x${vp.height}): ${saved}`)
    }
    await saveScreenshotLog('pruned-photo.log', logLines)
  })
})
