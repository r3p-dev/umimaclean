import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { AxeBuilder } from '@axe-core/playwright'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { OrderSource } from '#enums/order_source_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { Role } from '#enums/role_enum'
import Order from '#models/order'
import User from '#models/user'
import ProofPhotoService from '#services/proof_photo_service'
import env from '#start/env'
import { saveScreenshot } from '../helpers/screenshots.js'

const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])

const VIEWPORTS = [
  { name: '360', width: 360, height: 800 },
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

test.group('Walk-in browser flow (STAFF-12, STAFF-13, STAFF-15)', (group) => {
  const createdOrderIds: number[] = []
  const createdUserIds: number[] = []
  let tmpDir: string

  group.each.setup(async () => {
    await testUtils.db().seed()
    tmpDir = path.resolve('tmp/test-walkin-browser-photos')
    await mkdir(tmpDir, { recursive: true })
  })

  group.each.teardown(async () => {
    if (createdOrderIds.length > 0) {
      await Order.query().whereIn('id', createdOrderIds).delete()
      createdOrderIds.length = 0
    }
    if (createdUserIds.length > 0) {
      await User.query().whereIn('id', createdUserIds).delete()
      createdUserIds.length = 0
    }
    await rm(tmpDir, { recursive: true, force: true })
    await rm(new ProofPhotoService().storageRoot(), { recursive: true, force: true })
  })

  test('staff fills walk-in form, draft survives reload (STAFF-15), submits to inspection, and passes axe', async ({
    visit,
    assert,
  }) => {
    const staff = await User.create({
      fullName: 'Staf Kasir Browser',
      phone: '6281300009201',
      password: 'password123',
      role: Role.STAFF,
      isActive: true,
    })
    createdUserIds.push(staff.id)

    const photoPath = path.join(tmpDir, 'intake-browser.jpg')
    await writeFile(photoPath, VALID_JPEG)

    const page = await visit('/staf/masuk')
    await page.getByLabel('Nomor WhatsApp').fill('081300009201')
    await page.getByLabel('Kata sandi', { exact: true }).fill('password123')
    await page.getByRole('button', { name: 'Masuk' }).click()
    await page.waitForURL('**/staf')

    await page.goto('/staf/transaksi')
    await page.waitForSelector('h1:has-text("Transaksi Walk-in")')

    const recordEvidence = Boolean(env.get('EVIDENCE_MILESTONE'))
    if (recordEvidence) {
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height })
        await page.waitForTimeout(150)
        await saveScreenshot(page, `walk-in-form-${vp.name}.png`)
      }
      await page.setViewportSize({ width: 1440, height: 900 })
    }

    assert.deepEqual(await axeViolations(page), [])

    await page.getByLabel('Nomor WhatsApp').fill('081234569201')
    await page.getByLabel('Nama pelanggan').fill('Tamu Browser')
    await page.getByRole('button', { name: 'Tambah Helm' }).click()
    await page.getByLabel(/Catatan/).fill('Sol agak lepas')

    // STAFF-15: reload preserves text/number fields in localStorage.
    await page.reload()
    await page.waitForSelector('h1:has-text("Transaksi Walk-in")')
    assert.equal(await page.getByLabel('Nama pelanggan').inputValue(), 'Tamu Browser')
    assert.equal(await page.getByLabel('Helm', { exact: true }).inputValue(), '1')
    assert.equal(await page.getByLabel(/Catatan/).inputValue(), 'Sol agak lepas')

    await page.locator('#intake-photos').setInputFiles(photoPath)
    await page.getByRole('button', { name: /Simpan & Lanjut ke Pemeriksaan/ }).click()
    await page.waitForURL(/\/staf\/proses\/\d+\/periksa$/)

    const walkInCustomer = await User.findByOrFail('phone', '6281234569201')
    const created = await Order.query()
      .where('source', OrderSource.WALK_IN)
      .where('user_id', walkInCustomer.id)
      .firstOrFail()
    createdOrderIds.push(created.id)
    assert.equal(created.status, OrderStatus.IN_INSPECTION)

    const draftAfterSubmit = await page.evaluate(() =>
      (
        globalThis as unknown as { localStorage: { getItem: (key: string) => string | null } }
      ).localStorage.getItem('umima_walk_in_draft_v1')
    )
    assert.isNull(draftAfterSubmit)
  })
})
