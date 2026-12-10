import { test } from '@japa/runner'
import { AxeBuilder } from '@axe-core/playwright'
import testUtils from '@adonisjs/core/services/test_utils'
import { Role } from '#enums/role_enum'
import User from '#models/user'
import { saveScreenshot } from '../helpers/screenshots.js'

const VIEWPORTS = [
  { name: '360', width: 360, height: 780 },
  { name: '1440', width: 1440, height: 900 },
] as const

test.group('M10b Stop 3 Browser Flow (OWN-11, OWN-12)', (group) => {
  group.each.setup(async () => {
    await testUtils.db().seed()
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('owner views /admin/laporan, adds an operating cost, and sees Ekspor Excel link', async ({
    visit,
    assert,
  }) => {
    const owner = await User.findByOrFail('role', Role.ADMIN)
    owner.password = 'password123'
    owner.isActive = true
    await owner.save()

    const page = await visit('/staf/masuk')
    await page.getByLabel('Nomor WhatsApp').fill(owner.phone)
    await page.getByLabel('Kata sandi', { exact: true }).fill('password123')
    await page.getByRole('button', { name: 'Masuk' }).click()
    await page.waitForURL('**/admin')

    await page.goto('/admin/laporan')
    await page.getByRole('link', { name: 'Ekspor Excel' }).waitFor()

    await page.getByRole('button', { name: 'Tambah biaya' }).click()
    await page.getByLabel('Nominal (Rp)').fill('75000')
    await page.getByLabel('Catatan').fill('Beli deterjen sepatu')
    await page.getByRole('button', { name: 'Simpan' }).click()
    await page.getByText('Beli deterjen sepatu').waitFor()

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      const overflow = await page.evaluate(
        'document.documentElement.scrollWidth > document.documentElement.clientWidth'
      )
      assert.isFalse(overflow, `Overflow on /admin/laporan at ${vp.name}px`)
      const axe = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      assert.deepEqual(axe.violations, [], `Axe violations on /admin/laporan at ${vp.name}px`)
      await saveScreenshot(page, `m10b-stop3-reports-${vp.name}.png`)
    }
  })
})
