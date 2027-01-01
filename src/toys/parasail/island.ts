import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshLambertMaterial,
  Object3D,
} from 'three'
import { randomSequence } from './textures'
import { loft, Model, type XYZ } from './model'

const tau = 2 * Math.PI
function shore(angle: number) {
  return 1 + 0.095 * Math.sin(3 * angle) + 0.059 * Math.cos(5 * angle) + 0.037 * Math.cos(11 * angle)
}

function elevation(x: number, z: number) {
  const r = Math.hypot(x / 115, z / 84) / shore(Math.atan2(z / 84, x / 115))
  const hill = (cx: number, cz: number, size: number) =>
    Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (size * size))
  const peaks = 40 * hill(-25, 10, 32) + 29 * hill(41, -12, 26) + 22 * hill(-55, -5, 20)
  const rough = Math.sin(0.28 * x + 0.14 * z) * Math.cos(0.16 * z) * 2.1 + Math.cos(0.51 * x - 0.44 * z)
  return (1 - r) * 13 - 1.6 + Math.min(1, Math.max(0, (0.88 - r) * 4)) * (peaks + rough)
}

export function tropicalIsland() {
  const rand = randomSequence(4102)
  const group = new Group()
  const coordinates = [],
    colors: number[] = [],
    triangles = []
  const color = new Color()
  const n = 140
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * 286,
        z = (j / n - 0.5) * 216
      const y = elevation(x, z)
      coordinates.push(x, y, z)
      color.set(y < 1.86 ? 0xffedbd : y < 3.35 ? 0x8cac59 : 0x305936)
      color.multiplyScalar(0.78 + 0.32 * rand()).toArray(colors, colors.length)
      const a = j * (n + 1) + i
      if (i * j) triangles.push(a - n - 2, a - 1, a, a, a - n - 1, a - n - 2)
    }
  }
  const ground = new BufferGeometry()
  ground.setAttribute('position', new Float32BufferAttribute(coordinates, 3))
  ground.setAttribute('color', new Float32BufferAttribute(colors, 3))
  ground.setIndex(triangles)
  ground.computeVertexNormals()
  group.add(new Mesh(ground, new MeshLambertMaterial({ vertexColors: true })))

  const tree = new Object3D()
  const forest = new InstancedMesh(new IcosahedronGeometry(1, 0), new MeshLambertMaterial(), 3600)
  for (let i = 0; i < forest.count; i++) {
    const a = rand() * tau,
      r = Math.sqrt(rand()) * 0.78 * shore(a)
    const x = 115 * Math.cos(a) * r,
      z = 84 * Math.sin(a) * r
    const y = elevation(x, z)
    tree.position.set(x, y + 1, z)
    const size = 1.5 + rand() * 2.5
    tree.scale.set(size, size * (0.68 + rand() * 0.54), size)
    tree.rotation.set(rand(), a, rand())
    tree.updateMatrix()
    forest.setMatrixAt(i, tree.matrix)
    forest.setColorAt(i, color.setHSL(0.21 + rand() * 0.11, 0.34 + rand() * 0.26, 0.11 + rand() * 0.13))
  }
  group.add(forest)

  // Leaning trunks and arched, tapering fronds against the sand and skyline.
  const palms = new Model()
  const bark = new MeshLambertMaterial({ color: 0x70563e })
  const palmLeaf = new MeshLambertMaterial({ color: 0x416929, side: DoubleSide })
  for (let i = 0; i < 46; i++) {
    const a = rand() * tau,
      r = (0.78 + 0.076 * rand()) * shore(a)
    const x = 115 * r * Math.cos(a),
      z = 84 * r * Math.sin(a),
      y = elevation(x, z)
    const h = 8 + rand() * 9
    const tip: XYZ = [x + Math.cos(a) * h * 0.28, y + h, z + Math.sin(a) * h * 0.28]
    palms.pipe(bark, 0.29, [x, y - 0.9, z], [x, y + h * 0.37, z], tip)
    for (let k = 0; k < 10; k++) {
      const angle = (k * tau) / 10 + rand() * 0.42,
        len = 3.6 + rand() * 3.3
      const lift = 1 + rand() * 3.15
      const dx = Math.cos(angle),
        dz = Math.sin(angle)
      const rows: XYZ[][] = []
      for (let j = 0; j <= 5; j++) {
        const t = j / 5,
          width = 0.92 * Math.sin(Math.PI * t)
        rows.push(
          [-1, 0, 1].map((s) => [
            tip[0] + dx * t * len - dz * width * s,
            tip[1] + t * (lift * 2 - t * 6) - width * Math.abs(s) * 0.51,
            tip[2] + dz * t * len + dx * width * s,
          ]),
        )
      }
      palms.add(palmLeaf, loft(rows))
    }
  }
  group.add(palms.build())
  return group
}
