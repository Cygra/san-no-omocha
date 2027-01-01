import { TorusGeometry, Vector3 } from 'three'
import { enamel, loft, polished, Model, type XYZ } from './model'

export const fairlead = new Vector3(0, 2.22, 1.38)

export function speedboat() {
  const boat = new Model()
  const gel = enamel(0xf5f9ff, 65)
  const cushion = enamel(0xe9e4d9, 8, 0x171717)
  const teal = enamel(0x03afbb, 80)
  const navy = enamel(0x092133, 16)
  const rubber = enamel(0x131c25, 9, 0x181818)
  const steel = polished()
  const deck = enamel(0xc2c9c7, 8, 0x222222)
  const teak = enamel(0xb78457)
  const orange = enamel(0xfb5110)
  const glass = polished(true)

  // Station z, half-beam at the sheer, gunwale height, keel height.
  // A flared bow with two hard chines, tapering down to a flat transom.
  const stations = [
    [-6.06, 0.025, 1.48, 1.28],
    [-5.86, 0.42, 1.44, 0.68],
    [-5.46, 0.79, 1.36, 0.03],
    [-4.88, 1.14, 1.25, -0.39],
    [-4.1, 1.41, 1.15, -0.65],
    [-3.1, 1.61, 1.07, -0.78],
    [-2.1, 1.7, 1.01, -0.79],
    [-1, 1.76, 0.97, -0.78],
    [0.8, 1.79, 0.92, -0.74],
    [2.4, 1.78, 0.9, -0.69],
    [4.18, 1.735, 0.88, -0.6],
    [4.95, 1.68, 0.87, -0.53],
    [5.14, 1.57, 0.85, -0.51],
  ]
  for (const s of [-1, 1]) {
    const sections = stations.map(([z, w, y, k]) => {
      const p = (width: number, height: number): XYZ => [s * w * width, k + (y - k) * height, z]
      return [
        p(0, 0),
        p(0.8, 0.32),
        p(0.91, 0.36),
        p(0.94, 0.54),
        p(0.947, 0.58),
        p(0.99, 0.84),
        p(1, 0.88),
        p(1, 0.94),
        p(0.99, 1),
        p(0.87, 1),
        p(0.85, 0.73),
        p(0, 0.73),
      ]
    })
    const stripes = [gel, gel, teal, gel, teal, gel, rubber, gel, gel, gel, deck]
    stripes.forEach((finish, i) => {
      boat.add(finish, loft(sections.map((row) => [row[i], row[i + 1]])))
    })
    const stern = sections[sections.length - 1]
    boat.add(teal, loft(stern.slice(0, 9).map((p) => [p, [0, p[1], p[2]]])))
    boat.pipe(
      steel,
      0.028,
      ...sections.slice(1, 9).map((row) => [row[8][0] * 0.936, row[8][1] + 0.035, row[8][2]] as XYZ),
    )

    // Raised bow pulpit, rail legs, cleats, fenders and running lights.
    const rail = stations.slice(0, 7).map(([z, w, y]) => [s * w * 0.93, y + 0.36, z] as XYZ)
    boat.pipe(steel, 0.035, ...rail)
    for (const [x, y, z] of rail.filter((_, i) => i % 2 === 0))
      boat.pipe(steel, 0.024, [x, y, z], [x, y - 0.39, z + 0.08])
    for (const [z, w, y] of [stations[4], stations[8], stations[10]]) {
      boat.box(steel, [s * w * 0.93, y + 0.055, z], [0.095, 0.092, 0.31])
    }
    boat.oval(enamel(s === 1 ? 0x0dd888 : 0xe82518), [s * 1.43, 1.23, -3.8], [0.053, 0.067, 0.136])
    boat.pipe(rubber, 0.043, [1.73 * s, 0.94, 1.3], [1.84 * s, 0.64, 1.66], [1.8 * s, 0.38, 2.22])
    boat.oval(gel, [s * 1.82, 0.57, 1.85], [0.12, 0.14, 0.48])
  }
  boat.box(gel, [0, 0.84, 5.065], [3.13, 0.13, 0.23])
  boat.box(rubber, [0, 0.72, 5.158], [3.15, 0.067, 0.046])
  boat.box(navy, [0, 0.34, 5.28], [2.95, 0.15, 0.63], 0.07)
  boat.box(teak, [0, 0.431, 5.31], [2.78, 0.05, 0.51], 0.025)
  for (let i = -5; i <= 5; i++) boat.box(rubber, [i * 0.235, 0.46, 5.31], [0.018, 0.012, 0.51], 0.005)
  boat.box(gel, [0, 0.63, 2.79], [3.06, 0.46, 4.46], 0.07)
  boat.box(deck, [0, 0.867, 3.05], [2.84, 0.024, 3.42], 0.01)
  // Non-skid boarding deck, two flush hatches and their recessed latches.
  for (const s of [-1, 1]) {
    boat.box(rubber, [s * 0.688, 0.88, 3.13], [1.27, 0.028, 2.96])
    boat.box(gel, [s * 0.688, 0.902, 3.13], [1.216, 0.031, 2.9])
    boat.drum(navy, [s * 0.39, 0.922, 4.19], 0.062, 0.018)
    boat.box(teal, [s * 1.465, 0.892, 3], [0.084, 0.03, 3.78])
    for (const z of [2.1, 3.96]) boat.box(steel, [s * 1.237, 0.937, z], [0.087, 0.033, 0.205])
  }
  // Forward seating and footwell.
  boat.box(gel, [0, 0.8, -4.88], [1.02, 0.52, 1.03], 0.2)
  boat.box(cushion, [0, 0.9, -4.48], [1.81, 0.24, 0.69], 0.11)
  boat.drum(steel, [0, 1.27, -5.32], 0.147, 0.13)
  for (const s of [-1, 1]) {
    boat.box(gel, [s * 0.99, 0.647, -3.41], [0.57, 0.44, 1.78], 0.1)
    boat.box(cushion, [s * 0.99, 0.89, -3.36], [0.61, 0.15, 1.73], 0.07)
    boat.box(teal, [s * 1.27, 1.055, -3.21], [0.15, 0.29, 1.47], 0.07)
    boat.box(cushion, [s * 1.25, 1.09, -3.21], [0.16, 0.15, 1.49], 0.07)
  }
  // Moulded helm, raked wraparound windscreen, instruments, wheel and seats.
  boat.box(gel, [0, 0.96, -1.66], [2.37, 1.12, 0.86], 0.16, -0.13)
  boat.box(navy, [0, 1.51, -1.58], [2.2, 0.14, 0.74], 0.09)
  const screen: XYZ[][] = [-1, 1].flatMap((s) => {
    const side: XYZ[][] = [
      [
        [s * 1.17, 1.19, -0.61],
        [s * 1.12, 1.64, -0.46],
      ],
      [
        [s * 1.19, 1.45, -1.74],
        [s * 1.11, 2.16, -1.18],
      ],
      [
        [s * 0.97, 1.49, -2.04],
        [s * 0.9, 2.19, -1.61],
      ],
    ]
    return s === 1 ? side.reverse() : side
  })
  boat.add(glass, loft(screen))
  boat.pipe(steel, 0.036, ...screen.map((pair) => pair[1]))
  for (const pair of screen) boat.pipe(steel, 0.029, ...pair)
  boat.box(rubber, [0.42, 1.62, -1.46], [0.61, 0.36, 0.097], 0.04, -0.27)
  boat.box(glass, [0.42, 1.63, -1.39], [0.54, 0.29, 0.04], 0.04, -0.27)
  boat.add(steel, new TorusGeometry(0.167, 0.023, 8, 24).rotateX(-0.6), [0.47, 1.42, -1.1])
  for (const s of [-1, 1]) {
    boat.box(gel, [s * 0.533, 0.765, -0.36], [0.79, 0.74, 0.73], 0.09)
    boat.box(cushion, [s * 0.533, 1.14, -0.36], [0.81, 0.18, 0.74], 0.08)
    boat.box(teal, [s * 0.533, 1.43, 0.023], [0.796, 0.79, 0.21], 0.09, -0.12)
    boat.box(cushion, [s * 0.533, 1.51, -0.02], [0.804, 0.67, 0.18], 0.08, -0.12)
    // Stainless tubular frame for the sunshade.
    boat.pipe(
      steel,
      0.049,
      [s * 1.32, 0.74, 0.73],
      [s * 1.18, 2.81, -0.15],
      [s * 1.13, 2.87, -1.86],
      [s * 1.31, 0.76, -2.2],
    )
    boat.pipe(steel, 0.032, [s * 1.28, 1.24, 0.53], [s * 1.17, 2.82, -1.21])
    boat.pipe(steel, 0.028, [s * 1.28, 1.31, -2.1], [s * 1.18, 2.85, -0.85])
  }
  // Skipper under the bimini. No other passengers.
  const skin = enamel(0xac6844)
  boat.oval(gel, [0.48, 1.56, -0.47], [0.27, 0.46, 0.215])
  boat.oval(skin, [0.48, 2.025, -0.5], [0.138, 0.174, 0.15])
  boat.oval(navy, [0.48, 2.147, -0.545], [0.158, 0.102, 0.215])
  for (const s of [-1, 1])
    boat.pipe(
      skin,
      0.07,
      [0.48 + s * 0.21, 1.78, -0.49],
      [0.48 + s * 0.29, 1.5, -0.73],
      [0.48 + s * 0.14, 1.5, -1.09],
    )
  boat.box(gel, [0, 2.865, -0.94], [2.592, 0.126, 2.51], 0.065)
  boat.box(navy, [0, 2.946, -0.94], [2.56, 0.119, 2.49], 0.058)
  for (const s of [-1, 1]) boat.box(teal, [s * 1.096, 3.009, -0.94], [0.092, 0.018, 2.23])
  boat.drum(steel, [0, 3.18, -0.86], 0.048, 0.43)
  boat.drum(gel, [0, 3.432, -0.86], 0.109, 0.158)
  boat.pipe(steel, 0.017, [0.93, 2.94, -0.28], [0.93, 4.15, 0.04])

  // Hydraulic winch with a fairlead high enough to keep the line off the deck.
  boat.box(gel, [0, 1.03, 0.883], [2.243, 0.67, 0.604], 0.101)
  boat.drum(rubber, [0, 1.48, 0.905], 0.339, 1.16, Math.PI / 2)
  for (let i = -6; i <= 6; i++) boat.drum(steel, [i * 0.067, 1.48, 0.905], 0.361, 0.059, Math.PI / 2)
  for (const s of [-1, 1]) {
    boat.drum(navy, [s * 0.49, 1.48, 0.905], 0.414, 0.081, Math.PI / 2)
    boat.pipe(steel, 0.063, [s * 0.95, 0.92, 1.19], [s * 0.37, 2.13, 1.38], [0, 2.13, 1.38])
    boat.pipe(steel, 0.047, [s * 0.91, 1.19, 0.692], [s * 0.38, 2.09, 1.38])
    boat.add(orange, new TorusGeometry(0.276, 0.076, 10, 32).rotateY(Math.PI / 2), [s * 1.346, 1.402, 0.787])
    for (const sign of [-1, 1]) {
      boat.add(
        gel,
        new TorusGeometry(0.276, 0.079, 10, 8, 0.38).rotateZ(sign * Math.PI * 0.5 - 0.19).rotateY(Math.PI / 2),
        [s * 1.346, 1.402, 0.787],
      )
    }
  }
  boat.drum(steel, [0, 2.143, 1.38], 0.089, 0.564, Math.PI / 2)
  return boat.build(true)
}
