import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Mesh,
  Points,
  ShaderMaterial,
} from 'three'
import { type Flight, spacing, trailLength } from './flight'
import { type Sea, waves } from './ocean'
import { randomSequence } from './textures'

function spray(sea: Sea) {
  const rand = randomSequence(124)
  const geometry = new BufferGeometry()
  const seeds = Array.from({ length: 3 * 1650 }, rand)
  geometry.setAttribute('position', new Float32BufferAttribute(seeds, 3))
  const resolution = { value: 1 }
  const points = new Points(
    geometry,
    new ShaderMaterial({
      uniforms: { ...sea.uniforms, resolution },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
      ${waves}
      uniform float resolution;
      varying float opacity;
      varying float mist;
      void main() {
        float age = fract(position.x + time * (1.32 + position.z*.7));
        float s = position.y > .5 ? 1. : -1.;
        float seed = fract(position.y*2.);
        float z = -3.72 + 6.3 * seed + age*5.8;
        float spread = 1.12 + .85*smoothstep(-3.8,-.3,z) + age*(.54+position.z*1.5);
        float h = (1.-seed*.62) * age*(1.-age) * (1.6+position.z*4.6);
        vec3 p = (modelMatrix * vec4(s*spread, 0., z, 1.)).xyz;
        p.y += swell(p.xz + origin).y + h + .09;
        vec4 mv = viewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * mv;
        mist = step(.36, position.x);
        opacity = (1.-age*age) * mix(.97,.48,mist);
        gl_PointSize = max(1., resolution * mix(.048, .21 + position.y*.4, mist) / -mv.z);
      }`,
      fragmentShader: /* glsl */ `
      varying float opacity, mist;
      void main() {
        float r = length(gl_PointCoord - .5)*2.;
        float alpha = 1. - smoothstep(.52 - mist*.51,1.,r);
        gl_FragColor = vec4(.96,.99,1.,opacity*alpha);
      }`,
    }),
  )
  points.frustumCulled = false
  points.renderOrder = 2
  return { points, resolution }
}

export function wake(sea: Sea) {
  // Sweep a strip along historical positions. Its coordinates are signed
  // distance across the wake, and metres travelled since the boat passed.
  const across = 40,
    bowRows = 7
  const rows = trailLength + bowRows + 1
  const positions = new BufferAttribute(new Float32Array(rows * (across + 1) * 3), 3)
  positions.setUsage(DynamicDrawUsage)
  const indices = []
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j,
        b = a + across + 1
      indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position', positions)
  const foam = new Mesh(
    geometry,
    new ShaderMaterial({
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
      uniforms: sea.uniforms,
      vertexShader: /* glsl */ `
      ${waves}
      varying vec2 trail;
      varying vec2 p;
      void main() {
        p = position.xz + origin;
        float d = position.y;
        float x = (float(gl_VertexID % ${across + 1}) / ${across}. - .5) * (12. + max(0.,d)*.54);
        trail = vec2(x,d);
        float edge = abs(x) - (1.92 + d*.16);
        float ridge = exp(-edge*edge*.75) * .36 * (1. - smoothstep(4.,32.,d));
        float y = swell(p).y + .092 + ridge;
        gl_Position = projectionMatrix * viewMatrix * vec4(position.x, y, position.z, 1.);
      }`,
      fragmentShader: /* glsl */ `
      uniform sampler2D ripples;
      uniform float time;
      varying vec2 p;
      varying vec2 trail;
      void main() {
        float d = trail.y;
        float age = max(0.,d);
        float expand = sqrt(age+.5);
        float side = sign(trail.x);
        // Advect different scales at slightly different speeds, out from the hull.
        vec2 drift = vec2(side*.36,-.19) * time;
        vec4 low = texture2D(ripples, p*.043 + time*.003);
        vec2 warped = p + low.rg * .32 + low.ba * .73;
        vec4 eddy = texture2D(ripples, (warped - drift*.38)*.182);
        vec4 froth = texture2D(ripples, (warped + eddy.rb*.26 + drift*.31)*.63);
        vec4 grain = texture2D(ripples, p*1.46 - time*.08);
        float noise = (low.b-.5)*.71 + (eddy.b-.5)*.89 + (froth.b-.5)*.69 + (grain.a-.5)*.58;
        float x = abs(trail.x + (low.a-.5)*(.32 + age*.022));
        float rim = 1.92 + d*.16 + .12*sin(d*1.37) + noise * (.3 + expand*.19);
        float w = .61 + expand*.184;
        float delta = (x - rim) / w;
        float crest = exp(-delta*delta*1.13) * (1. - smoothstep(10.,58.,d));
        float churn = 1. - smoothstep(.65,3.9,abs(x-rim)/w);
        float wash = smoothstep(4.8,6.2,d) * exp(-pow(x / (.38 + age*.057), 2.));
        float rails = smoothstep(5.,9.,d) * exp(-abs(x-.5-age*.059)*2.2);
        float jets = wash * (.95 - smoothstep(6.,24.,d)*.74) + rails*.53;
        float fade = smoothstep(-4.55,-1.25,d+noise) * (1.-smoothstep(25.,89.,age+noise*7.));
        float bubbles = max(crest, jets)*.79 + churn*.11 + noise*1.32 + (grain.a-.5)*.62;
        float lace = smoothstep(.31,.91,bubbles);
        float body = max(churn*.36+crest*.47, wash*.83+rails*.41);
        float alpha = max(lace, body + noise*.55) * fade;
        alpha *= smoothstep(.03,.32,body) * (1.-smoothstep(4.9+.25*age,6.+.27*age,x));
        vec3 turquoise = mix(vec3(.06,.34,.51), vec3(.40,.82,.88), body);
        vec3 color = mix(turquoise, vec3(.99,1.,1.), .93*lace + .11*grain.a);
        gl_FragColor = vec4(color, clamp(alpha,0.,1.));
      }`,
    }),
  )
  foam.frustumCulled = false
  foam.renderOrder = 1
  const { points, resolution } = spray(sea)
  function update(flight: Flight, focalLength: number) {
    points.rotation.y = -flight.heading
    resolution.value = focalLength
    for (let i = 0; i < rows; i++) {
      const index = i - bowRows
      const sample = flight.trail[index - 1]
      const angle = sample?.heading ?? flight.heading
      const cos = Math.cos(angle),
        sin = Math.sin(angle)
      const d = sample ? (index - 1) * spacing + flight.distance : index * spacing
      const x = sample ? sample.x - flight.position.x : -sin * d
      const z = sample ? sample.z - flight.position.y : cos * d
      const width = 12 + Math.max(0, d) * 0.54
      for (let j = 0; j <= across; j++) {
        const lateral = width * (j / across - 0.5)
        positions.setXYZ(i * (across + 1) + j, x + lateral * cos, d, z + lateral * sin)
      }
    }
    positions.needsUpdate = true
  }
  return { foam, points, update }
}
