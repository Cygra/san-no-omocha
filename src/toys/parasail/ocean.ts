import {
  BackSide,
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  RepeatWrapping,
  ShaderMaterial,
  SphereGeometry,
  TextureLoader,
  Vector2,
  Vector3,
} from 'three'
import skyUrl from './sky.webp'
import { seaTexture } from './textures'
import type { Flight } from './flight'

// Each row is a horizontal wave vector, angular frequency and amplitude.
// The same long waves drive the hull, the water mesh and the foam surface.
const swells = [
  [0.48, 0.26, 2.31, 0.158],
  [-0.28, 0.74, 2.78, 0.096],
  [1.03, -0.33, 3.25, 0.063],
  [-0.62, -1.45, 3.93, 0.036],
]
export function swell(x: number, z: number, time: number) {
  let y = 0
  for (const [kx, kz, rate, height] of swells) y += height * Math.sin(kx * x + kz * z - rate * time)
  return y
}

export const waves = /* glsl */ `
  uniform float time;
  uniform vec2 origin;
  // Horizontal derivatives in xz, height in y.
  vec3 swell(vec2 p) {
    vec3 value = vec3(0.);
    ${swells
      .map(
        ([x, z, rate, amp]) => `{
      vec2 k = vec2(${x}, ${z});
      float phase = dot(k, p) - time * ${rate};
      value.xz -= k * cos(phase) * ${amp};
      value.y += sin(phase) * ${amp};
    }`,
      )
      .join('\n')}
    // Flatten displacement before the sea grid becomes coarser than the
    // wake strip. Keep the normals for lighting right out to the horizon.
    value.y *= 1. - smoothstep(32., 56., length(p-origin));
    return value;
  }
`

// The sky panorama and sea shaders both use display-referred RGB. The source
// covers only the upper hemisphere. Use an explicit mip to avoid a line at the azimuth seam.
const sky = /* glsl */ `
  uniform sampler2D clouds;
  uniform vec3 sun;
  vec3 atmosphere(vec3 ray, float level) {
    float u = atan(ray.x, -ray.z) * 0.15915494 + 0.461;
    float h = max(ray.y, 0.);
    float elevation = asin(min(h,1.)) * .63662;
    elevation += .195*sin(3.14159*elevation);
    vec3 photo = textureLod(clouds, vec2(u, elevation), level).rgb;
    vec3 blue = vec3(.145,.46,.89) + vec3(.54,.36,.105)*exp(-7.3*h);
    float lit = pow(max(0., dot(ray, sun)), 9.);
    float density = smoothstep(.53,.96,photo.r - .062*lit);
    vec3 white = photo * vec3(1.18,1.18,1.15);
    vec3 skyColor = mix(blue,white,density*.76);
    return skyColor + lit * vec3(.22,.13,.063);
  }
`

// Exponentially spaced rings concentrate vertices near the boat and rider.
function seaGrid() {
  const points = [],
    indices = []
  const segments = 224
  for (let ring = 0; ring <= 164; ring++) {
    const radius = ring <= 112 ? ring * 0.5 : 56 * Math.pow(1.084, ring - 112)
    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * 2 * Math.PI
      points.push(Math.sin(angle) * radius, 0, Math.cos(angle) * radius)
      if (!ring) continue
      const a = ring * segments + i,
        b = ring * segments + ((i + 1) % segments)
      indices.push(a - segments, a, b, b, b - segments, a - segments)
    }
  }
  const grid = new BufferGeometry()
  grid.setIndex(indices)
  grid.setAttribute('position', new Float32BufferAttribute(points, 3))
  return grid
}

export function ocean() {
  const panorama = new TextureLoader().load(skyUrl)
  panorama.wrapS = RepeatWrapping
  const uniforms = {
    time: { value: 0 },
    heading: { value: new Vector2() },
    origin: { value: new Vector2() },
    island: { value: new Vector2() },
    sun: { value: new Vector3(0.674, 0.48, -0.562).normalize() },
    clouds: { value: panorama },
    ripples: { value: seaTexture() },
  }
  const dome = new Mesh(
    new SphereGeometry(1, 48, 32),
    new ShaderMaterial({
      uniforms,
      side: BackSide,
      depthWrite: false,
      vertexShader: /* glsl */ `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww;
      }`,
      fragmentShader: /* glsl */ `
      ${sky}
      varying vec3 ray;
      void main() {
        gl_FragColor = vec4(atmosphere(normalize(ray),.45), 1.);
      }`,
    }),
  )
  dome.frustumCulled = false
  dome.renderOrder = 1
  const surface = new Mesh(
    seaGrid(),
    new ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
      ${waves}
      varying vec3 vPos;
      varying vec2 slope;
      void main() {
        vec3 wave = swell(position.xz + origin);
        slope = wave.xz;
        vPos = position + vec3(0., wave.y, 0.);
        gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.);
      }`,
      fragmentShader: /* glsl */ `
      ${sky}
      uniform sampler2D ripples;
      uniform float time;
      uniform vec2 origin, island, heading;
      varying vec3 vPos;
      varying vec2 slope;
      void main() {
        vec3 eye = cameraPosition - vPos;
        float dist = length(eye);
        eye /= dist;
        vec2 p = vPos.xz + origin;
        // Four overlapping wave bands travelling in different directions.
        mat2 wind = mat2(.8,.6,-.6,.8);
        mat2 chop = mat2(.28,-.96,.96,.28);
        vec4 a = texture2D(ripples, p * vec2(.018, .027) - time * vec2(.012, .039));
        vec4 b = texture2D(ripples, wind * p * vec2(.041,.054) + time * vec2(.02,-.043));
        vec4 c = texture2D(ripples, chop * p * .125 - time * vec2(.048,-.031));
        vec4 d = texture2D(ripples, p * .313 + time * vec2(.01,.084));
        vec2 grad = slope * (1. - smoothstep(51.,126.,dist)) + (a.rg - .5) * vec2(.34,.53) + (b.rg - .5) * wind * .41
                         + (c.rg - .5) * chop * .29 + (d.rg - .5) * .2;
        grad *= 1. - .75*smoothstep(75.,190.,dist);
        vec2 farRipples = textureLod(ripples, p*.011 + time*vec2(.01,.017), 1.9).rg - .5;
        grad += farRipples * .28 * smoothstep(58.,150.,dist);
        vec3 n = normalize(vec3(grad.x, 1., grad.y));
        vec3 r = reflect(-eye, n);
        float facing = clamp(dot(eye, n), 0., 1.);
        float fresnel = .035 + .965 * pow(1. - facing, 4.);
        float crest = vPos.y + a.a * .35 + b.a * .16;
        float depth = smoothstep(.12,.82, eye.y);
        vec3 deep = mix(vec3(.017,.185,.398), vec3(.004,.084,.24), depth);
        float scatter = .45 + .54*dot(n, sun) + .40*crest + .19*(b.b + a.b - 1.);
        vec3 base = deep * scatter + vec3(.0,.05,.11) * max(0., crest);
        float reef = length((vPos.xz - island) * vec2(.78,1.));
        base = mix(base, vec3(.008,.65,.70)*scatter, 1. - smoothstep(94.,161.,reef + a.b*15.));
        vec3 reflection = atmosphere(r,6.5) * vec3(.565,.78,.96);
        reflection *= .56 + .44 * smoothstep(-.15,.15,r.y);
        vec3 water = sqrt(mix(base*base, reflection*reflection, min(.83,fresnel)));
        // Sun glitter with a broader halo under the sharp highlights.
        float spec = max(0., dot(r, sun));
        float sparkle = 1.55*pow(spec, 1200.) + .27*pow(spec, 128.) + .07*pow(spec, 18.);
        water += vec3(1.,.96,.88)*sparkle;
        float foam = smoothstep(.76,.95,a.a*.51+b.a*.28+c.a*.21+vPos.y*.34);
        water += foam * smoothstep(.56,.85,d.a) * vec3(.43,.49,.52);
        vec2 boat = vec2(dot(heading,vPos.xz), dot(vec2(-heading.y,heading.x), vPos.xz));
        float shadow = length((boat+vec2(.18,.76))*vec2(.18,.46));
        water *= .45 + .55*smoothstep(.68,1.42,shadow);
        float haze = smoothstep(64.,260.,dist)*.73 + smoothstep(260.,1300.,dist)*.27;
        vec3 farSea = vec3(.155,.35,.635) + .10 * pow(max(0.,dot(-eye,sun)),4.);
        vec3 ocean = mix(water, farSea, haze);
        if (reef < 147.) {
          float sand = reef + 5.*farRipples.x + 7.*sin(atan(vPos.z-island.y,vPos.x-island.x)*6.);
          vec3 lagoon = mix(vec3(.1,.56,.67),vec3(.42,.82,.8),1.-smoothstep(80.,110.,sand));
          // Keep ripples and the hull shadow visible in the shallows.
          float tint = mix(.36,1.,smoothstep(36.,110.,dist));
          ocean = mix(ocean,lagoon,tint*(1.-smoothstep(90.,129.,sand)));
        }
        gl_FragColor = vec4(ocean, 1.);
      }`,
    }),
  )
  surface.renderOrder = -1
  function update(flight: Flight, island: Vector3) {
    uniforms.time.value = flight.time
    uniforms.origin.value.copy(flight.position)
    uniforms.heading.value.set(Math.sin(flight.heading), -Math.cos(flight.heading))
    uniforms.island.value.set(island.x, island.z)
  }
  return { surface, dome, uniforms, update }
}

export type Sea = ReturnType<typeof ocean>
