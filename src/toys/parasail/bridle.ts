import { CatmullRomCurve3, CylinderGeometry, Matrix4, type Material, TubeGeometry, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { enamel, loft, Model, polished, type XYZ } from './model'

// Local +Y runs up the link towards the pilot. Both attachments wrap around
// the cross section of the frame, in the plane perpendicular to the gate.
const frame = new Matrix4()
  .makeRotationY(-0.068)
  .multiply(new Matrix4().makeRotationX(1.075))
  .multiply(new Matrix4().makeRotationY(0.22))
  .setPosition(-0.153, 0.066, -1.25)
const sleeveEnd = -0.106
// Recess the moving end so changes of tow angle never open a gap at the lip.
export const towAnchor = new Vector3(0, sleeveEnd + 0.003, 0).applyMatrix4(frame)

export function bridle() {
  const model = new Model()
  const steel = polished()
  const rubber = enamel(0x152133, 14, 0x242b34)
  const lock = enamel(0x394759, 32, 0x939cab)
  const gold = enamel(0xffb620, 14, 0x353535)
  gold.emissive.set(0xae7006)
  const fabric = enamel(0x222938, 9, 0x13171a)
  const rope = enamel(0x50657a, 18)

  const hinge = new Vector3(-0.019, 0.026, 0)
  const nose = new Vector3(-0.027, 0.099, 0)
  const crown = 0.13
  const spine = new CatmullRomCurve3([
    hinge,
    new Vector3(-0.016, 0.01, 0),
    new Vector3(0, 0, 0),
    new Vector3(0.017, 0.008, 0),
    new Vector3(0.021, 0.029, 0),
    new Vector3(0.027, 0.098, 0),
    new Vector3(0.023, 0.122, 0),
    new Vector3(0.012, crown, 0),
    new Vector3(-0.012, crown, 0),
    new Vector3(-0.024, 0.123, 0),
    nose,
  ])
  model.add(steel, new TubeGeometry(spine, 88, 0.0059, 18))

  // A straight hinged gate closes the opening in the forged body.
  const direction = nose.clone().sub(hinge)
  const angle = Math.atan2(-direction.x, direction.y)
  function gatePart(m: Material, at: number, radius: number, length: number) {
    const center = hinge.clone().lerp(nose, at)
    model.drum(m, center.toArray(), radius, length, angle)
  }
  gatePart(steel, 0.5, 0.0055, direction.length())
  model.oval(steel, hinge.toArray(), [0.0072, 0.008, 0.007])
  model.add(lock, new CylinderGeometry(0.0028, 0.0028, 0.015, 16).rotateX(Math.PI / 2), hinge.toArray())
  gatePart(lock, 0.84, 0.0083, 0.034)
  gatePart(gold, 0.68, 0.0086, 0.0035)
  for (let i = 0; i < 6; i++) gatePart(rubber, 0.74 + i * 0.05, 0.0087, 0.0013)
  gatePart(steel, 1.06, 0.0084, 0.0025)

  // Folded webbing under the wide end. The two legs return to a common
  // reinforced neck before the yellow straps diverge to the risers.
  const fold: XYZ[][] = []
  function section(y: number, z: number, dy: number, dz: number) {
    const w = 0.012
    fold.push([
      [-w, y, z],
      [w, y, z],
      [w, y + dy, z + dz],
      [-w, y + dy, z + dz],
      [-w, y, z],
    ])
  }
  section(0.187, -0.001, 0, -0.004)
  for (let i = 0; i <= 18; i++) {
    const a = (Math.PI * i) / 18
    const y = -Math.sin(a),
      z = -Math.cos(a)
    section(crown + 0.007 * y, 0.007 * z, 0.004 * y, 0.004 * z)
  }
  section(0.187, 0.001, 0, 0.004)
  model.add(fabric, loft(fold))
  const inverse = frame.clone().invert()
  for (const side of [-1, 1]) {
    const start = new Vector3(side * 0.006, 0.178, 0)
    const tip = new Vector3(side * 0.69, 0.962, 0.052).applyMatrix4(inverse)
    const along = tip.clone().sub(start)
    const length = along.length()
    along.normalize()
    const width = new Vector3(along.y, -along.x, 0).normalize()
    const normal = width.clone().cross(along)
    const belt = new Matrix4().makeBasis(width, along, normal).setPosition(start.lerp(tip, 0.5))
    model.add(fabric, new RoundedBoxGeometry(0.041, length, 0.005, 1, 0.002).applyMatrix4(belt))
    model.add(gold, new RoundedBoxGeometry(0.034, length, 0.0058, 1, 0.0015).applyMatrix4(belt))
  }
  model.box(fabric, [0, 0.18, 0], [0.052, 0.038, 0.016], 0.004)
  for (const y of [0.17, 0.19]) {
    for (let i = -4; i <= 4; i++) model.box(lock, [i * 0.005, y, 0], [0.0034, 0.0016, 0.017], 0.0006)
  }

  // Spliced tow eye over the narrow end, tapering into the live line.
  const eye = [new Vector3(0, -0.062, -0.0056), new Vector3(0, -0.027, -0.011)]
  for (let i = 0; i <= 12; i++) {
    const a = (Math.PI * i) / 12
    eye.push(new Vector3(0, 0.012 * Math.sin(a), -0.012 * Math.cos(a)))
  }
  eye.push(new Vector3(0, -0.027, 0.011), new Vector3(0, -0.062, 0.0056))
  model.add(rope, new TubeGeometry(new CatmullRomCurve3(eye), 56, 0.0056, 12))
  const throat = -0.048
  model.add(rubber, new CylinderGeometry(0.0135, 0.007, throat - sleeveEnd, 24, 1, true), [
    0,
    (throat + sleeveEnd) / 2,
    0,
  ])
  model.drum(lock, [0, throat - 0.003, 0], 0.014, 0.007)
  model.drum(lock, [0, sleeveEnd + 0.003, 0], 0.008, 0.007)
  const link = model.build()
  link.applyMatrix4(frame)
  return link
}
