import './style.css'
import { toys, type Toy } from './toys'

const app = document.querySelector<HTMLElement>('#app')!
const bar = document.querySelector<HTMLElement>('.bar')!
const nav = bar.querySelector('nav')!
const back = nav.querySelector<HTMLAnchorElement>('.back')!
const empty = document.querySelector<HTMLTemplateElement>('#empty')!
const homeTitle = document.title

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string) {
  const node = document.createElement(tag)
  if (text) node.textContent = text
  if (className) node.className = className
  return node
}

function card(toy: Toy) {
  const link = element('a', '', 'card')
  link.href = '#/' + toy.id
  const image = element('img')
  image.loading = 'lazy'
  image.alt = ''
  image.src = toy.thumbnail
  link.append(image, element('h2', toy.title), element('p', toy.description))
  return link
}

let collectionScroll = 0
let selectedToy: Toy | undefined

function showCollection() {
  document.title = homeTitle
  bar.append(nav)
  app.append(bar)
  if (toys.length === 0) {
    app.append(empty.content.cloneNode(true))
    return
  }

  const grid = element('div', '', 'grid')
  const links = toys.map(card)
  grid.append(...links)
  app.append(grid)
  window.scrollTo(0, collectionScroll)
  if (selectedToy) {
    const link = links[toys.indexOf(selectedToy)]
    link.focus({ preventScroll: true })
    link.scrollIntoView({ block: 'nearest' })
    selectedToy = undefined
  }
}

let dispose: (() => void) | undefined

async function showToy(toy: Toy) {
  document.title = toy.title + ' · ' + homeTitle
  const host = element('section', '', 'stage')
  host.setAttribute('aria-label', toy.title)
  const status = element('p', '加载中…')
  // 导航随场景一起进入浏览器全屏。
  host.append(nav, status)
  app.append(host)
  window.scrollTo(0, 0)
  if (selectedToy) back.focus({ preventScroll: true })

  try {
    const { default: mount } = await toy.load()
    // 加载期间可能已切换页面。
    if (!host.isConnected) return
    dispose = mount(host)
    status.remove()
  } catch (error) {
    if (!host.isConnected) return
    console.error(error)
    status.setAttribute('role', 'alert')
    status.textContent = '玩具加载失败，请刷新重试。'
  }
}

function render() {
  const toy = toys.find(({ id }) => location.hash === '#/' + id)
  if (app.querySelector('.grid')) {
    collectionScroll = window.scrollY
    selectedToy = toy
  }
  dispose?.()
  dispose = undefined
  app.replaceChildren()
  if (toy) void showToy(toy)
  else showCollection()
}

window.addEventListener('hashchange', render)
render()
