import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright'
import { createServer } from 'vite'

let browser, server, url
const repository = 'https://github.com/Cygra/san-no-omocha'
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
  // 只在当前测试标签页替换玩具列表。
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

test('空玩具箱只显示占位图和首页导航', async t => {
  const page = await open(t, 0)
  await page.waitForSelector('.empty')
  assert.equal(await page.locator('.card, canvas').count(), 0)
  assert.equal(await page.title(), '玩具箱')
  assert.equal(await page.locator('h1').innerText(), '玩具箱')
  assert.equal(await page.getByRole('link', { name: '查看代码仓库' }).getAttribute('href'), repository)
  assert.equal(await page.getByRole('link', { name: '回首页' }).count(), 0)
  assert.ok(await page.evaluate(() => [...document.images].every(img => img.naturalWidth > 0)))
})

test('卡片适配桌面、平板和手机，返回首页时释放场景并恢复位置', async t => {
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
  assert.equal(await page.title(), '标题 7 · 玩具箱')
  assert.equal(await page.locator('.stage').getAttribute('aria-label'), '标题 7')
  assert.equal(await page.locator('header, h1, p').count(), 0)
  await page.getByRole('link', { name: '回首页' }).click()
  await page.waitForSelector('.grid')
  assert.equal(await page.title(), '玩具箱')
  assert.equal(await page.locator('.bar .github').count(), 1)
  assert.equal(await page.evaluate(() => window.disposed), true)
  assert.ok(await page.evaluate(() => window.scrollY > 0))
})

test('直达链接刷新和横竖屏切换后画布铺满视口，右上角保留两个导航按钮', async t => {
  const page = await open(t, 1, '#/test-0')
  await page.waitForSelector('canvas')
  await page.reload()
  await page.waitForSelector('canvas')
  const links = page.getByRole('navigation').getByRole('link')
  assert.equal(await links.count(), 2)
  const github = page.getByRole('link', { name: '查看代码仓库' })
  assert.equal(await github.getAttribute('href'), repository)
  assert.equal(await github.getAttribute('target'), '_blank')
  for (const [width, height] of [[1440, 900], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(() => {
      const canvas = document.querySelector('canvas')
      return canvas.width === innerWidth && canvas.height === innerHeight
    })
    assert.deepEqual(await page.locator('canvas').boundingBox(), { x: 0, y: 0, width, height })
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight), height)
    for (const link of await links.all()) {
      const box = await link.boundingBox()
      assert.ok(box.x >= width - 110 && box.x + box.width <= width && box.y >= 0 && box.y < 30)
      assert.ok(box.width <= 44 && box.height <= 44)
      await link.click({ trial: true })
    }
  }
})

test('加载失败时仍可查看仓库，按回车可回到原卡片', async t => {
  const page = await open(t, 2)
  await page.route('**/src/stage.ts*', route => route.abort())
  const card = page.locator('.card').last()
  await card.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('alert').waitFor()
  assert.equal(await page.getByRole('alert').innerText(), '玩具加载失败，请刷新重试。')
  assert.equal(await page.locator('.stage .github').getAttribute('href'), repository)
  assert.equal(await page.locator('.back:focus').count(), 1)
  await page.keyboard.press('Enter')
  await page.waitForSelector('.grid')
  assert.equal(await page.locator('.card:focus').getAttribute('href'), '#/test-1')
})

test('快艇跟随视线转向并留下弯曲的航迹', async () => {
  const { Flight, spacing, speed } = await server.ssrLoadModule('/src/toys/parasail/flight.ts')
  for (const sign of [-1, 1]) {
    const flight = new Flight()
    const start = flight.heading
    flight.advance(3, sign * 0.6)
    assert.ok((flight.heading - start) * sign > 0.7)
    assert.ok((flight.trail[0].heading - flight.trail[30].heading) * sign > 0.4)
    const [a, b] = flight.trail
    assert.ok(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - spacing) < 0.001)
    flight.advance(2, 0)
    assert.ok(Math.abs(flight.turn) < 0.001)
  }
  const straight = new Flight()
  straight.advance(5, Math.PI)
  assert.equal(straight.turn, 0)
  assert.ok(Math.abs(straight.position.length() - speed * 5) < 0.001)
})

test('从起点转向小岛，回正后快艇直驶到近岸再自动绕开', async () => {
  const { Flight, speed } = await server.ssrLoadModule('/src/toys/parasail/flight.ts')
  const { shoals } = await server.ssrLoadModule('/src/toys/parasail/coast.ts')
  const flight = new Flight()
  const gap = () => Math.min(...shoals.map(p => Math.hypot(p.x - flight.position.x, p.z - flight.position.y)))
  flight.advance(8.8, 0.7)
  flight.advance(27, 0)
  assert.ok(gap() < 80 && Math.abs(flight.turn) < 0.001)
  const heading = flight.heading
  let closest = Infinity
  for (let i = 0; i < 250; i++) {
    const before = flight.position.clone()
    flight.advance(0.1, 0)
    assert.ok(Math.abs(flight.position.distanceTo(before) - speed * 0.1) < 0.001)
    closest = Math.min(closest, gap())
  }
  assert.ok(closest > 7 && closest < 16)
  assert.ok(Math.abs(flight.heading - heading) > 1)
  assert.ok(gap() > 80 && Math.abs(flight.turn) < 0.001)
})

test('从不同方向持续朝岛心打舵，船、拖绳和伞仍在浅滩外', async () => {
  const { Flight } = await server.ssrLoadModule('/src/toys/parasail/flight.ts')
  const { islandCenter, shoals } = await server.ssrLoadModule('/src/toys/parasail/coast.ts')
  for (let i = 0; i < 16; i++) {
    const flight = new Flight()
    const angle = i * Math.PI / 8
    flight.heading = flight.bearing = angle
    flight.position.set(islandCenter.x - 200 * Math.sin(angle), islandCenter.z + 200 * Math.cos(angle))
    const pos = flight.position
    for (let j = 0; j < 400; j++) {
      const target = Math.atan2(islandCenter.x - pos.x, pos.y - islandCenter.z)
      flight.advance(0.1, target - flight.heading)
      // 用 29 米覆盖拖绳的最大水平投影，沿全段为船身和伞面留出余量。
      const dx = -Math.sin(flight.bearing), dz = Math.cos(flight.bearing)
      for (const point of shoals) {
        const x = point.x - pos.x, z = point.z - pos.y
        const along = Math.max(0, Math.min(29, x * dx + z * dz))
        const gapSq = (x - along * dx) ** 2 + (z - along * dz) ** 2
        assert.ok(gapSq > 6.2 ** 2, `入射角 ${angle}，第 ${j} 步过于靠近浅滩`)
      }
    }
  }
})

test('海上拖曳伞支持拖动、回正、浏览器全屏下的导航和重新进入', async t => {
  const page = await browser.newPage({ viewport: { width: 800, height: 640 } })
  t.after(() => page.close())
  const errors = []
  page.on('pageerror', error => errors.push(String(error)))
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.goto(url)
  const card = page.locator('a[href="#/parasail"]')
  await card.click()
  const canvas = page.locator('canvas')
  await canvas.waitFor()
  await page.waitForFunction(() => document.querySelector('canvas').width > 300)
  const { x, y, width, height } = await canvas.boundingBox()
  await page.mouse.move(x + width * 0.5, y + height * 0.83)
  await page.mouse.down()
  await page.mouse.move(x + width * 0.5, y + height * 0.1)
  assert.equal(await canvas.evaluate(el => el.style.cursor), 'grabbing')
  await page.mouse.up()
  await page.waitForFunction(() => document.querySelector('canvas').style.cursor === 'grab')
  await page.getByRole('button', { name: '视角回正' }).click()
  await page.getByRole('button', { name: '全屏', exact: true }).click()
  await page.getByRole('button', { name: '退出全屏' }).waitFor()
  assert.equal(await page.locator(':fullscreen nav a').count(), 2)
  await page.getByRole('link', { name: '回首页' }).click()
  await card.waitFor()
  await page.waitForFunction(() => !document.fullscreenElement)
  assert.equal(await page.locator('canvas, .parasail-actions').count(), 0)
  await card.click()
  await canvas.waitFor()
  assert.equal(await canvas.count(), 1)
  assert.deepEqual(errors, [])
})
