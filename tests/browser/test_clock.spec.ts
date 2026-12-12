import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import { TEST_START } from '#tests/helpers/clock'

test.group('Test clock (D136)', () => {
  test('the server and the page both start at the fixed test time and keep running', async ({
    visit,
    assert,
  }) => {
    const page = await visit('/')
    const pageNow = await page.evaluate(() => Date.now())
    const serverNow = DateTime.now().toMillis()

    // Both clocks run from TEST_START; the suite takes minutes, not hours.
    assert.isAtLeast(serverNow, TEST_START.toMillis())
    assert.isBelow(serverNow - TEST_START.toMillis(), 60 * 60 * 1000)
    assert.isBelow(Math.abs(pageNow - serverNow), 60 * 1000)
  })
})
