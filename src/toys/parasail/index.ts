import {
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  Material,
  MathUtils,
  Mesh,
  PCFShadowMap,
  Points,
  Vector3,
} from 'three'
import { createStage } from '../../stage'
import { speedboat } from './boat'
import { actions, lookAround } from './controls'
import { Flight } from './flight'
import { tropicalIsland } from './island'
import { parasail, towLine } from './parasail'
import { ocean, swell } from './ocean'
import { wake } from './wake'

export default function mount(host: HTMLElement) {
  const { scene, camera, renderer, dispose } = createStage(host)
  const canvas = renderer.domElement
  const controls = lookAround(canvas)
  const removeActions = actions(host, controls.reset)
  const flight = new Flight()
  const sea = ocean()
  const trail = wake(sea)
  const boat = speedboat()
  const island = tropicalIsland()
  scene.fog = new FogExp2(0x81bce4, 0.00115)
  const rig = new Group()
  const harness = parasail(sea.uniforms.sun.value)
  const line = towLine()
  scene.add(line.cord)
  rig.add(harness)
  rig.add(camera)
  camera.position.set(0, 0, 0)
  camera.near = 0.056
  camera.far = 4200
  scene.add(sea.dome, sea.surface, trail.foam, trail.points, boat, rig, island)

  const sun = new DirectionalLight(0xfff4dc, 2.55)
  sun.position.copy(sea.uniforms.sun.value).multiplyScalar(18)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 5, far: 32 })
  sun.shadow.normalBias = 0.018
  sun.shadow.bias = -0.00025
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  scene.add(new HemisphereLight(0xe3f3ff, 0x6398bb, 1.82), sun)

  let lastTime = 0
  const ahead = new Vector3()
  function frame(now: number) {
    const dt = lastTime ? MathUtils.clamp((now - lastTime) / 1000, 0, 0.1) : 0
    lastTime = now
    controls.update(dt)
    const { yaw, pitch } = controls.view
    flight.advance(dt, yaw)
    const { time, position, heading, bearing, turn } = flight
    const parallax = 92 / (950 + position.length())
    island.position.set(-position.x * parallax, 0, 450 - position.y * parallax)
    sea.update(flight, island.position)
    ahead.set(Math.sin(heading), 0, -Math.cos(heading))
    const bow = swell(position.x + 3 * ahead.x, position.y + 3 * ahead.z, time)
    const stern = swell(position.x - 3 * ahead.x, position.y - 3 * ahead.z, time)
    boat.position.y = (bow + stern) * 0.4 + 0.04
    boat.rotation.set(
      0.044 + Math.atan2(bow - stern, 6) * 0.67,
      -heading,
      -0.48 * turn + 0.025 * Math.sin(2.35 * time),
      'YXZ',
    )

    const altitude = 12.25 + 0.52 * Math.sin(time * 0.57) + 0.19 * Math.sin(time * 1.23)
    const distance = Math.sqrt(30.3 ** 2 - (altitude - 1.6) ** 2)
    rig.position.set(-Math.sin(bearing) * distance, altitude, Math.cos(bearing) * distance)
    rig.rotation.y = -bearing
    harness.rotation.set(
      0.016 * Math.sin(time * 1.12),
      0.021 * Math.sin(0.69 * time),
      0.018 * Math.cos(time * 0.83) + 0.12 * turn,
    )
    line.update(harness, boat, time)
    camera.rotation.set(
      pitch + 0.007 * Math.sin(0.72 * time),
      -yaw + 0.087,
      -0.012 * Math.sin(0.59 * time) - 0.07 * turn,
      'YXZ',
    )
    const forwardFov = MathUtils.clamp(58 + (1.27 - camera.aspect) * 18, 58, 75)
    const overheadFov = Math.max(94, MathUtils.radToDeg(2 * Math.atan(0.93 / camera.aspect)))
    camera.fov = MathUtils.lerp(forwardFov, overheadFov, MathUtils.smoothstep(pitch, 0.3, Math.PI / 2))
    camera.updateProjectionMatrix()
    trail.update(flight, canvas.height * 0.5 * camera.projectionMatrix.elements[5])
    renderer.render(scene, camera)
  }
  renderer.setAnimationLoop(frame)
  return () => {
    controls.dispose()
    removeActions()
    const materials = new Set<Material>()
    scene.traverse((node) => {
      if (!(node instanceof Mesh || node instanceof Points)) return
      node.geometry.dispose()
      const m = node.material
      if (Array.isArray(m)) m.forEach((mat) => materials.add(mat))
      else materials.add(m)
    })
    materials.forEach((m) => m.dispose())
    sea.uniforms.clouds.value.dispose()
    sea.uniforms.ripples.value.dispose()
    sun.shadow.dispose()
    dispose()
  }
}
