import { test } from '@japa/runner'
import limiter from '@adonisjs/limiter/services/main'
import testUtils from '@adonisjs/core/services/test_utils'
import { saveElementScreenshot, saveScreenshot } from '#tests/helpers/screenshots'
import { axeViolations, seedShopWithoutOrders } from './journeys/journey_helpers.js'

const WIDTHS = [360, 1440] as const

test.group('M13 stop 2: landing and shared footer', (group) => {
  group.each.setup(async () => {
    await limiter.clear(['memory'])
    await (
      await testUtils.db().truncate()
    )()
    await seedShopWithoutOrders()
  })

  group.each.teardown(async () => {
    await (
      await testUtils.db().truncate()
    )()
  })

  test('landing (/) and /syarat render without overflow at 360 and 1440', async ({
    visit,
    assert,
  }) => {
    const phase = process.env.M13_PHASE || 'after'
    const recordScreenshots = process.env.M13_CAPTURE === '1'

    const page = await visit('/')
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 })
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(200)
      if (width === 360) {
        const overflow = await page.evaluate(
          'document.documentElement.scrollWidth > window.innerWidth'
        )
        assert.isFalse(overflow, '/ should not overflow horizontally at 360px')
      }
      if (recordScreenshots) {
        await saveScreenshot(page, `m13-stop2-${phase}-landing-${width}.png`)
        await saveElementScreenshot(
          page.locator('#cek-area'),
          `m13-stop2-${phase}-area-${width}.png`
        )
        await saveElementScreenshot(
          page.locator('footer'),
          `m13-stop2-${phase}-footer-${width}.png`
        )
        const metrics = await page.evaluate(`(() => {
          const pill = document.querySelector('#cek-area [data-slot="input-group"]').getBoundingClientRect()
          const inputEl = document.getElementById('area-name')
          const input = inputEl.getBoundingClientRect()
          const padLeft = parseFloat(getComputedStyle(inputEl).paddingLeft)
          const btn = document.querySelector('#cek-area button[type="submit"]').getBoundingClientRect()
          return {
            width: window.innerWidth,
            pillHeight: pill.height,
            inputTextStartFromPillLeft: (input.left - pill.left) + padLeft,
            btnRightGapFromPillRight: pill.right - btn.right,
            btnHeight: btn.height,
          }
        })()`)
        console.log('AREA_PILL_METRICS', JSON.stringify(metrics))
      }
    }

    if (phase !== 'before') {
      assert.deepEqual(await axeViolations(page), [])
    }

    await page.goto('/syarat')
    await page.setViewportSize({ width: 360, height: 800 })
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(200)
    const legalOverflow = await page.evaluate(
      'document.documentElement.scrollWidth > window.innerWidth'
    )
    assert.isFalse(legalOverflow, '/syarat should not overflow horizontally at 360px')
    if (recordScreenshots) {
      await saveScreenshot(page, `m13-stop2-${phase}-syarat-360.png`)
    }
  })
})
