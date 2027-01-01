export const islandCenter = { x: 0, z: 450 }
export const radiusX = 115
export const radiusZ = 84

export function shore(angle: number) {
  return 1 + 0.095 * Math.sin(3 * angle) + 0.059 * Math.cos(5 * angle) + 0.037 * Math.cos(11 * angle)
}

// Follow the -1.6 m depth contour of the beach, including the shallows
// beyond the visible sand. Sample once, in world coordinates.
const samples = 256
export const shoals = Array.from({ length: samples }, (_, i) => {
  const angle = (i * 2 * Math.PI) / samples
  const r = shore(angle)
  return {
    x: islandCenter.x + radiusX * Math.cos(angle) * r,
    z: islandCenter.z + radiusZ * Math.sin(angle) * r,
  }
})
