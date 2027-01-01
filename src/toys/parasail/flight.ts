import { MathUtils, Vector2 } from 'three'

export const speed = 10.4
export const spacing = 0.65
export const trailLength = 146
export const defaultPitch = -0.323
const { clamp, damp } = MathUtils

// Metres, +x east and -z north. A positive bearing turns to starboard.
export class Flight {
  time = 0
  heading = 0.49
  bearing = 0
  turn = 0
  distance = 0
  readonly position = new Vector2()
  readonly trail = Array.from({ length: trailLength }, (_, i) => {
    const d = i * spacing
    return { x: -Math.sin(this.heading) * d, z: Math.cos(this.heading) * d, heading: this.heading }
  })

  advance(dt: number, look: number) {
    const side = Math.sin(look)
    const input = Math.sign(side) * clamp((Math.abs(side) - 0.035) * 2.7, 0, 1)
    const steering = input * MathUtils.smoothstep(Math.cos(look), -0.95, -0.38)
    // Integrate in short steps so a slow frame never skips a wake sample.
    while (dt > 0) {
      const step = Math.min(1 / 60, dt)
      dt -= step
      this.time += step
      this.turn = damp(this.turn, steering * 0.32, 4.5, step)
      this.heading += this.turn * step

      // The tow line swings towards the new course with a delay. A crosswind
      // keeps the pilot slightly outside the centre of the prop wash.
      const drift = 0.355 * Math.cos(this.heading - 0.4) + 0.08 * Math.sin(this.time * 0.41)
      const crosswind = drift * (1 - 0.83 * Math.abs(steering))
      this.bearing += Math.sin(this.heading - this.bearing - crosswind) * step * 0.45
      const dx = Math.sin(this.heading)
      const dz = -Math.cos(this.heading)
      this.position.x += dx * step * speed
      this.position.y += dz * step * speed
      this.distance += step * speed
      if (this.distance >= spacing) {
        this.distance -= spacing
        const point = this.trail.pop()!
        point.x = this.position.x - dx * this.distance
        point.z = this.position.y - dz * this.distance
        point.heading = this.heading
        this.trail.unshift(point)
      }
    }
  }
}
