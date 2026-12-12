import { test } from '@japa/runner'
import { cspViolations, reactErrors } from '#tests/helpers/page_problems'

test.group('Content Security Policy and React errors in the browser (D140)', () => {
  test('a script without the nonce is blocked and recorded as a violation', async ({
    visit,
    assert,
  }) => {
    const page = await visit('/')
    await page.addScriptTag({ content: 'window.injected = true' }).catch(() => {})
    await page.waitForTimeout(200)

    assert.isUndefined(await page.evaluate(() => (globalThis as any).injected))
    assert.isNotEmpty(cspViolations)
    // This test wants the violation; clear it so the suite's CSP guard passes.
    cspViolations.length = 0
  })

  test('a React nesting error in the console is recorded, so the test fails', async ({
    visit,
    assert,
  }) => {
    const page = await visit('/')
    // The message React logs for a <div> inside a <p> during hydration.
    await page.evaluate(() =>
      console.error(
        'In HTML, <div> cannot be a descendant of <p>. This will cause a hydration error.'
      )
    )
    await page.waitForTimeout(200)

    assert.lengthOf(reactErrors, 1)
    reactErrors.length = 0
  })
})
