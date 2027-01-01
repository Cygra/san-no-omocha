import { MathUtils } from 'three'
import { defaultPitch } from './flight'
import './controls.css'

export function lookAround(canvas: HTMLCanvasElement) {
  let pointer: number | null = null
  let x = 0,
    y = 0
  const view = { yaw: 0, pitch: defaultPitch }
  const keys = new Set<string>()
  const abort = new AbortController()
  const options = { signal: abort.signal }

  function reset() {
    view.yaw = 0
    view.pitch = defaultPitch
  }
  function drag(yaw: number, pitch: number) {
    view.yaw += yaw
    view.pitch = MathUtils.clamp(view.pitch + pitch, -Math.PI / 2, Math.PI / 2)
  }
  canvas.tabIndex = 0
  canvas.style.touchAction = 'none'
  canvas.style.cursor = 'grab'
  canvas.setAttribute('aria-label', '按住拖动或用方向键环顾，左右看控制转向，双击或按空格回正')
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || pointer !== null) return
      pointer = e.pointerId
      canvas.setPointerCapture(pointer)
      canvas.style.cursor = 'grabbing'
      x = e.clientX
      y = e.clientY
    },
    options,
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerId !== pointer) return
      const scale = Math.max(300, Math.min(860, canvas.clientHeight))
      drag(
        ((e.clientX - x) * Math.PI * 1.33) / Math.min(1100, canvas.clientWidth),
        ((y - e.clientY) * 3.6) / scale,
      )
      x = e.clientX
      y = e.clientY
    },
    options,
  )
  canvas.addEventListener(
    'lostpointercapture',
    (e) => {
      if (e.pointerId !== pointer) return
      pointer = null
      canvas.style.cursor = 'grab'
    },
    options,
  )
  canvas.addEventListener('dblclick', reset, options)
  canvas.addEventListener(
    'keydown',
    (e) => {
      if (e.code === 'Space' || e.code === 'Home') reset()
      else if (/^Arrow(Up|Down|Left|Right)$/.test(e.code)) keys.add(e.code)
      else return
      e.preventDefault()
    },
    options,
  )
  canvas.addEventListener('keyup', (e) => keys.delete(e.code), options)
  canvas.addEventListener('blur', () => keys.clear(), options)
  function update(dt: number) {
    const held = (key: string) => Number(keys.has('Arrow' + key))
    drag((held('Right') - held('Left')) * dt * 1.45, (held('Up') - held('Down')) * dt * 1.16)
  }
  return { view, update, reset, dispose: () => abort.abort() }
}

export function actions(host: HTMLElement, reset: () => void) {
  const panel = document.createElement('div')
  panel.className = 'controls parasail-actions'
  function button(label: string, path: string, click: () => void) {
    const button = document.createElement('button')
    button.type = 'button'
    button.onclick = click
    panel.append(button)
    function setIcon(label: string, path: string) {
      button.title = label
      button.setAttribute('aria-label', label)
      button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`
    }
    setIcon(label, path)
    return setIcon
  }
  button(
    '视角回正',
    'M3 12H6M18 12H21M12 3V6M12 18V21M20 12a8 8 0 1 1-16 0a8 8 0 1 1 16 0 M14 12a2 2 0 1 1-4 0a2 2 0 1 1 4 0',
    reset,
  )
  const expand = 'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15'
  const shrink = 'M9 4V9H4M20 9H15V4M15 20V15H20M4 15H9V20'
  if (document.fullscreenEnabled) {
    const toggle = button('全屏', expand, () => {
      const change = document.fullscreenElement === host ? document.exitFullscreen() : host.requestFullscreen()
      change.catch(() => toggle('全屏请求失败，点击重试', expand))
    })
    host.onfullscreenchange = () => {
      if (document.fullscreenElement === host) toggle('退出全屏', shrink)
      else toggle('全屏', expand)
    }
  }
  host.append(panel)
  return () => {
    host.onfullscreenchange = null
    panel.remove()
  }
}
