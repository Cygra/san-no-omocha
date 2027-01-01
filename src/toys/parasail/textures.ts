import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'

export function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Periodic value noise. Bake once on the CPU so even the fine spray and
// whitecaps can use filtered, tileable samples at grazing angles.
export function seaTexture() {
  const rand = randomSequence(763)
  const size = 512
  const bytes = new Uint8ClampedArray(size * size * 4)
  const height = new Float32Array(size * size)
  const noise = new Float32Array(size * size)
  const grid = Float32Array.from(height, () => rand() * 2 - 1)
  for (let n = 4; n <= size; n *= 2) {
    const mask = n - 1
    const weight = (4 / n) ** 0.62
    for (let y = 0; y < size; y++) {
      const v = (y * n) / size
      const row = Math.floor(v) * n,
        next = ((Math.floor(v) + 1) & mask) * n
      const f = v % 1,
        fy = f * f * (3 - 2 * f)
      for (let x = 0; x < size; x++) {
        const u = (x * n) / size
        const a = Math.floor(u),
          b = (a + 1) & mask
        const g = u % 1,
          fx = g * g * (3 - 2 * g)
        const lo = grid[row + a] * (1 - fx) + grid[row + b] * fx
        const hi = grid[next + a] * (1 - fx) + grid[next + b] * fx
        const value = lo + (hi - lo) * fy
        const i = y * size + x
        noise[i] += value * weight
        if (n >= 16 && n <= 128) height[i] += value * (16 / n) ** 1.23
      }
    }
  }
  const at = (x: number, y: number) => height[(y & (size - 1)) * size + (x & (size - 1))]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      // Steepen crests while retaining long, broad troughs.
      const strength = 380 + 140 * height[i]
      bytes[i * 4] = 128 + strength * (at(x - 1, y) - at(x + 1, y))
      bytes[i * 4 + 1] = 128 + strength * (at(x, y - 1) - at(x, y + 1))
      bytes[i * 4 + 2] = 128 + noise[i] * 87
      bytes[i * 4 + 3] = 128 + height[i] * 90
    }
  }
  const texture = new DataTexture(new Uint8Array(bytes.buffer), size, size)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}
