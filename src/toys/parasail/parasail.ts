import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
} from 'three'
import { enamel, polished, Model, type XYZ } from './model'
import { bridle, towAnchor } from './bridle'
import { fairlead } from './boat'

const gores = 24
const anchor = (side: number): XYZ => [side * 0.69, 1.04, 0.036]

// Inflated fabric between radial load tapes. r runs from crown vent to skirt.
function fabricPoint(panel: number, u: number, r: number): XYZ {
  const a = ((panel + u) * Math.PI * 2) / gores
  const phi = 0.105 + r * 1.385
  const bulge = Math.pow(Math.sin(u * Math.PI), 0.65) * Math.sin(phi)
  const radius = (4.76 + 0.172 * bulge) * Math.sin(phi)
  const z = radius * Math.cos(a)
  const scallop = Math.pow(r, 10) * bulge * 0.28
  return [radius * Math.sin(a), 5.98 + (3.07 + bulge * 0.25) * Math.cos(phi) + z * 0.19 + scallop, z + 0.82]
}

function canopy() {
  const positions = [],
    indices = [],
    uv = []
  const steps = 24,
    divisions = 12
  for (let i = 0; i < gores; i++) {
    for (let j = 0; j <= steps; j++) {
      for (let k = 0; k <= divisions; k++) {
        const n = positions.length / 3
        const u = k / divisions,
          r = j / steps
        positions.push(...fabricPoint(i, u, r))
        uv.push(i + u, r)
        // Slots in the aft panels let air spill out under the reinforced lip.
        if (!j || !k || ((i < 3 || i >= gores - 3) && j === 17 && k > 1 && k < divisions)) continue
        indices.push(n - divisions - 2, n - divisions - 1, n, n, n - 1, n - divisions - 2)
      }
    }
  }
  const cloth = new BufferGeometry()
  cloth.setAttribute('position', new Float32BufferAttribute(positions, 3))
  cloth.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  cloth.setIndex(indices)
  cloth.computeVertexNormals()
  return new Mesh(
    cloth,
    new ShaderMaterial({
      side: DoubleSide,
      uniforms: { light: { value: new Vector3() } },
      vertexShader: /* glsl */ `
      varying vec2 panel;
      varying vec3 n;
      void main() {
        panel = uv;
        n = mat3(modelMatrix)*normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: /* glsl */ `
      varying vec2 panel;
      varying vec3 n;
      uniform vec3 light;
      void main() {
        float i = floor(panel.x);
        float x = fract(panel.x);
        float r = panel.y;
        float dist = min(x, 1.-x);
        // Radial colour bands, concentric reinforcements and ripstop seams.
        float band = mod(i, 12.);
        band = min(band,11.-band);
        vec3 c = vec3(1.,.235,.108);
        if (band>=1.) c=vec3(1.,.48,.037);
        if (band>=2.) c=vec3(1.,.78,.08);
        if (band>=3.) c=vec3(1.,.982,.875);
        if (band>=4.) c=vec3(.045,.737,.82);
        if (band>=5.) c=vec3(.04,.36,.77);
        if (r<.165 || r>.903) c = mix(vec3(.04,.215,.48),c,.15);
        if ((r>.165 && r<.192) || (r>.875 && r<.903)) c=vec3(1.,.99,.908);
        float incidence = abs(dot(normalize(n),light));
        float ripple = sin(103.*x+sin(r*37.+i)*2.)*.016 + sin(221.*r+sin(x*17.))*.009;
        float edge = exp(-dist*13.);
        float lighting = .82 + incidence*.29 + .042*sin(3.14159*x) + ripple*(.53+edge*2.);
        float seam = 1.-smoothstep(.003,.014,dist);
        float tape = 1.-smoothstep(.002,.005,abs(fract(3.*r+.001)-.5)/3.);
        c *= lighting - edge*.16 - seam*.21 - tape*.13;
        gl_FragColor = vec4(c,1.);
      }`,
    }),
  )
}

export function parasail(sun: Vector3) {
  const sail = canopy()
  sail.material.uniforms.light.value = sun
  const gear = new Model()
  const black = enamel(0x15202b, 16)
  const line = enamel(0xe0d3b4, 18)
  const yellow = enamel(0xffb70e, 21)
  const silver = polished()
  const red = enamel(0xe74921)

  for (let i = 0; i < gores; i++) {
    const side = i < gores / 2 ? 1 : -1
    const end = fabricPoint(i, 0, 1)
    gear.pipe(line, 0.008, anchor(side), end)
    gear.pipe(black, 0.012, end, fabricPoint(i, 0.5, 1), fabricPoint(i + 1, 0, 1))
    gear.pipe(black, 0.015, fabricPoint(i, 0, 0), fabricPoint(i + 1, 0, 0))
    const [x, y, z] = end
    const [a, b, c] = anchor(side)
    gear.pipe(black, 0.009, [a, b, c], [a + (x - a) * 0.09, b + (y - b) * 0.09, c + (z - c) * 0.09])
  }
  for (const s of [-1, 1]) {
    // Padded risers.
    const top = anchor(s)
    gear.add(silver, new TorusGeometry(0.054, 0.011, 8, 30).scale(1, 1.24, 1), top)
    gear.pipe(black, 0.022, [s * 0.56, -1.35, 0.26], [s * 0.62, 0.03, 0.32], [s * 0.69, 0.985, 0.036])
    gear.pipe(yellow, 0.012, [s * 0.56, -1.35, 0.244], [s * 0.62, 0.03, 0.304], [s * 0.69, 0.98, 0.02])
    gear.box(black, [s * 0.682, 0.858, 0.05], [0.102, 0.105, 0.1], 0.014)
    gear.box(red, [s * 0.659, 0.54, 0.201], [0.063, 0.15, 0.062], 0.012, -0.32)
  }
  const harness = gear.build()
  harness.add(sail, bridle())
  return harness
}

// A tapered, tensioned line from the splice sleeve to the moving winch.
export function towLine() {
  const steps = 42,
    sides = 8
  const positions = new Float32BufferAttribute(new Float32Array((steps + 1) * sides * 3), 3)
  const indices = []
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides)
      indices.push(a, a + sides, b, b, a + sides, b + sides)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', positions)
  geometry.setIndex(indices)
  const cord = new Mesh(geometry, enamel(0x54677a, 21, 0x606d83))
  cord.frustumCulled = false
  const start = new Vector3(),
    end = new Vector3(),
    center = new Vector3()
  const across = new Vector3(),
    up = new Vector3(),
    vertical = new Vector3(0, 1, 0)
  function update(harness: Group, boat: Group, t: number) {
    harness.localToWorld(start.copy(towAnchor))
    boat.localToWorld(end.copy(fairlead))
    up.subVectors(end, start).normalize()
    across.crossVectors(up, vertical).normalize()
    up.crossVectors(across, up)
    for (let i = 0; i <= steps; i++) {
      const u = (i / steps) ** 1.55
      const sag = 4 * u * (1 - u)
      center.lerpVectors(start, end, u)
      center.y -= sag * (0.225 + 0.019 * Math.sin(7 * t - 16 * u))
      center.addScaledVector(across, sag * (0.12 + 0.018 * Math.sin(5 * t - 11 * u)))
      const radius = 0.0056 + u * 0.018
      for (let j = 0; j < sides; j++) {
        const theta = (j * 2 * Math.PI) / sides
        const x = Math.cos(theta) * radius,
          y = Math.sin(theta) * radius
        positions.setXYZ(
          i * sides + j,
          center.x + across.x * x + up.x * y,
          center.y + across.y * x + up.y * y,
          center.z + across.z * x + up.z * y,
        )
      }
    }
    positions.needsUpdate = true
    geometry.computeVertexNormals()
  }
  return { cord, update }
}
