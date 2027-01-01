import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright'
import { createServer } from 'vite'

let browser, server, url
before(async () => {
  server = await createServer({
    server: { host: '127.0.0.1', port: 0 },
    optimizeDeps: { include: ['three'] },
  })
  await server.listen()
  url = server.resolvedUrls.local[0]
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
})

after(async () => {
  await browser?.close()
  await server?.close()
})

async function open(t, count, hash = '') {
  const page = await browser.newPage()
  t.after(() => page.close())
  page.setDefaultTimeout(8000)
  // Intercept the catalogue in this test tab only. No fixtures go into the bundle.
  await page.route('**/src/toys/index.ts*', route => route.fulfill({
    contentType: 'text/javascript',
    body: `
      export const toys = Array.from({ length: ${count} }, (_, i) => ({
        id: 'test-' + i, title: '标题 ' + i, description: '描述 ' + i,
        thumbnail: './box.svg',
        load: async () => {
          const { createStage } = await import('/src/stage.ts')
          return { default(host) {
            const { dispose } = createStage(host)
            return () => {
              dispose()
              window.disposed = true
            }
          }}
        }
      }))
    `,
  }))
  await page.goto(url + hash)
  return page
}

test('empty gallery has no cards and links to the public repository', async t => {
  const page = await open(t, 0)
  await page.waitForSelector('.empty')
  assert.equal(await page.locator('.card, canvas').count(), 0)
  assert.equal(await page.locator('.github').getAttribute('href'), 'https://github.com/Cygra/san-no-omocha')
  assert.ok(await page.evaluate(() => [...document.images].every(img => img.naturalWidth > 0)))
})

test('cards adapt to desktop, tablet and phone, then open and dispose a stage', async t => {
  const page = await open(t, 8)
  await page.waitForSelector('.card')
  assert.equal(await page.locator('.card').count(), 8)
  assert.equal(await page.locator('.card img').count(), 8)
  assert.equal(await page.locator('.card p').first().innerText(), '描述 0')
  for (const [width, cols] of [[1280, 3], [820, 2], [375, 1]]) {
    await page.setViewportSize({ width, height: 800 })
    const positions = await page.locator('.card').evaluateAll(cards => cards.map(c => c.offsetLeft))
    assert.equal(new Set(positions).size, cols)
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
  }
  await page.locator('.card').last().click()
  await page.waitForSelector('.stage canvas')
  assert.equal(await page.locator('h1').innerText(), '标题 7')
  await page.locator('.back').click()
  await page.waitForSelector('.grid')
  assert.equal(await page.evaluate(() => window.disposed), true)
  assert.ok(await page.evaluate(() => window.scrollY > 0))
})

test('direct links survive reload and resize the WebGL canvas', async t => {
  const page = await open(t, 1, '#/test-0')
  await page.waitForSelector('canvas')
  await page.reload()
  await page.waitForSelector('canvas')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForFunction(() => {
    const canvas = document.querySelector('canvas')
    return canvas.width === canvas.parentElement.clientWidth && canvas.height === canvas.parentElement.clientHeight
  })
})

test('keyboard users can return to the same card after a module fails to load', async t => {
  const page = await open(t, 2)
  await page.route('**/src/stage.ts*', route => route.abort())
  const card = page.locator('.card').last()
  await card.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('alert').waitFor()
  assert.equal(await page.locator('.back:focus').count(), 1)
  await page.keyboard.press('Enter')
  await page.waitForSelector('.grid')
  assert.equal(await page.locator('.card:focus').getAttribute('href'), '#/test-1')
})
