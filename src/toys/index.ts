export interface Toy {
  /** Stable URL segment, e.g. lowercase words separated with hyphens. */
  id: string
  title: string
  description: string
  thumbnail: string
  load: () => Promise<{ default: (host: HTMLElement) => () => void }>
}

// 首页按数组顺序展示。只在进入详情时通过 load 动态导入场景代码。
export const toys: Toy[] = []
