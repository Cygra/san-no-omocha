import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Material,
  Mesh,
  MeshPhongMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type XYZ = [number, number, number]
export function enamel(color: number, gloss = 35, specular = 0x444444) {
  return new MeshPhongMaterial({ color, shininess: gloss, specular, side: DoubleSide })
}

// Build a surface between successive cross sections, keeping hard edges
// between separate panels and smooth normals within a panel.
export function loft(rows: XYZ[][]) {
  const g = new BufferGeometry()
  const cols = rows[0].length
  const indices = []
  for (let i = 1; i < rows.length; i++) {
    for (let j = 1; j < cols; j++) {
      const k = i * cols + j
      indices.push(k - cols - 1, k - cols, k, k, k - 1, k - cols - 1)
    }
  }
  g.setAttribute('position', new Float32BufferAttribute(rows.flat(2), 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// Bake fixed parts together by finish. Only the whole boat or harness moves.
export class Model {
  private parts = new Map<Material, BufferGeometry[]>()
  add(material: Material, geometry: BufferGeometry, at?: XYZ) {
    if (at) geometry.translate(...at)
    if (!this.parts.has(material)) this.parts.set(material, [])
    geometry.deleteAttribute('uv')
    this.parts.get(material)!.push(geometry.index ? geometry.toNonIndexed() : geometry)
  }
  box(m: Material, at: XYZ, size: XYZ, radius = 0.03, lean = 0) {
    this.add(m, new RoundedBoxGeometry(...size, 1, radius).rotateX(lean), at)
  }
  pipe(m: Material, radius: number, ...points: XYZ[]) {
    const path = new CatmullRomCurve3(points.map((p) => new Vector3(...p)))
    this.add(m, new TubeGeometry(path, points.length === 2 ? 1 : points.length * 4, radius, 8))
  }
  drum(m: Material, at: XYZ, radius: number, height: number, rotation = 0) {
    this.add(m, new CylinderGeometry(radius, radius, height, 20).rotateZ(rotation), at)
  }
  oval(m: Material, at: XYZ, scale: XYZ) {
    this.add(m, new SphereGeometry(1, 16, 10).scale(...scale), at)
  }
  build(shadows = false) {
    const group = new Group()
    for (const [material, parts] of this.parts) {
      const mesh = new Mesh(mergeGeometries(parts), material)
      mesh.castShadow = mesh.receiveShadow = shadows
      group.add(mesh)
    }
    return group
  }
}

// Polished fittings pick up the bright sky and a dark band of reflected
// ocean. A simple horizon is sufficient at the screen size of these parts.
export function polished(glass = false) {
  const material = enamel(glass ? 0x153a48 : 0x768995, 74, 0xf7faff)
  material.onBeforeCompile = (shader) => {
    shader.uniforms.polish = { value: glass ? 0.24 : 0.77 }
    shader.fragmentShader =
      'uniform float polish;\n' +
      shader.fragmentShader.replace(
        '#include <envmap_fragment>',
        /* glsl */ `
      vec3 eye = normalize(vViewPosition);
      vec3 ray = reflect(-eye, normal) * mat3(viewMatrix);
      vec3 sky = mix(vec3(1.1,1.2,1.25), vec3(.13,.32,.54), smoothstep(.04,.64,ray.y));
      vec3 sea = vec3(.009,.035,.09) + .085 * abs(ray.y);
      vec3 reflected = mix(sea, sky, smoothstep(-.055,.055,ray.y));
      float grazing = pow(1. - clamp(dot(normal,eye),0.,1.), 4.);
      outgoingLight = outgoingLight*(1.-polish*.67) + reflected*mix(polish,1.,grazing);
      `,
      )
  }
  return material
}
