import { PerspectiveCamera, Scene, WebGLRenderer } from 'three'

// 从玩具模块按需导入，首页不加载 Three.js。
export function createStage(host: HTMLElement) {
  const scene = new Scene()
  const camera = new PerspectiveCamera(45, 1, 0.1, 1000)
  camera.position.z = 5
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  host.append(renderer.domElement)

  function resize() {
    const { clientWidth: width, clientHeight: height } = host
    if (!width || !height) return
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(width, height, false)
    renderer.render(scene, camera)
  }

  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()

  function dispose() {
    observer.disconnect()
    renderer.setAnimationLoop(null)
    renderer.dispose()
    renderer.domElement.remove()
  }

  return { scene, camera, renderer, dispose }
}
