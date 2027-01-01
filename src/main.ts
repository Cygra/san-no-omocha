import './style.css'
import { toys, type Toy } from './toys'

const app = document.querySelector<HTMLElement>('#app')!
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

function showCollection() {
  document.title = homeTitle
  if (toys.length === 0) {
    app.append(empty.content.cloneNode(true))
    return
  }

  const section = element('section', '', 'collection')
  const grid = element('div', '', 'grid')
  grid.append(...toys.map(card))
  section.append(element('h1', '玩具箱'), grid)
  app.append(section)
  window.scrollTo(0, collectionScroll)
}

let dispose: (() => void) | undefined

async function showToy(toy: Toy) {
  document.title = toy.title + ' · San no Omocha'
  const heading = element('div', '', 'toy-heading')
  const back = element('a', '← 玩具箱', 'back')
  back.href = '#/'
  heading.append(element('h1', toy.title), back)
  const host = element('div', '加载中…', 'stage')
  host.setAttribute('aria-label', toy.title)
  app.append(heading, element('p', toy.description, 'toy-description'), host)
  window.scrollTo(0, 0)

  try {
    const { default: mount } = await toy.load()
    // Another navigation may have removed the stage while the chunk was loading.
    if (!host.isConnected) return
    host.replaceChildren()
    dispose = mount(host)
  } catch (error) {
    console.error(error)
    host.textContent = '玩具加载失败，请刷新重试。'
  }
}

function render() {
  if (app.querySelector('.grid')) collectionScroll = window.scrollY
  dispose?.()
  dispose = undefined
  app.replaceChildren()
  const toy = toys.find(({ id }) => location.hash === '#/' + id)
  if (toy) void showToy(toy)
  else showCollection()
}

window.addEventListener('hashchange', render)
render()
