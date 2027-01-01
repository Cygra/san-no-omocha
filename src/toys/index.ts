import cover from './parasail/cover.webp'

export interface Toy {
  /** Stable URL segment, e.g. lowercase words separated with hyphens. */
  id: string
  title: string
  description: string
  thumbnail: string
  load: () => Promise<{ default: (host: HTMLElement) => () => void }>
}

// 首页按数组顺序展示。只在进入详情时通过 load 动态导入场景代码。
export const toys: Toy[] = [
  {
    id: 'parasail',
    title: '海上拖曳伞',
    description: '按住拖动环顾四周，左右看控制快艇转弯。抬头看伞，回头找小岛，双击回正。',
    thumbnail: cover,
    load: () => import('./parasail'),
  },
]
