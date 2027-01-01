# San no Omocha

[打开玩具箱](https://cygra.github.io/san-no-omocha/) · 用 Three.js、TypeScript 和 Vite 搭建的互动玩具与实验合集。

## 本地开发

使用 Node.js 20 或更高版本。

```sh
npm ci
npm run dev
```

## 添加玩具

1. 在 `src/toys/<id>/` 放置入口 `index.ts` 和缩略图 `cover.webp`。缩略图建议用 16:10，例如 960 × 600。
2. 在 [src/toys/index.ts](./src/toys/index.ts) 导入缩略图，将以下字段添加到 `toys` 数组。数组顺序就是首页顺序。将 `<id>` 换成唯一的英文小写短名，可用数字和连字符。
   ```ts
   import cover from './<id>/cover.webp'

   // 添加到 toys 数组的对象
   {
     id: '<id>',
     title: '标题',
     description: '一句话描述或玩法提示',
     thumbnail: cover,
     load: () => import('./<id>/index'),
   }
   ```
3. 玩具入口默认导出 `(host: HTMLElement) => () => void`。在 `host` 里创建内容，返回离开页面时调用的清理函数。可按需使用 [createStage](./src/stage.ts) 创建场景、透视相机和自动适配容器的渲染器。
   ```ts
   import { createStage } from '../../stage'

   export default function mount(host: HTMLElement) {
     const { scene, camera, renderer, dispose } = createStage(host)
     // 在这里添加场景内容和交互。
     renderer.setAnimationLoop(() => renderer.render(scene, camera))

     return () => {
       // 释放玩具自己的几何体、材质、纹理、控件和事件监听器。
       dispose()
     }
   }
   ```

首页不创建 WebGL 上下文。打开 `#/<id>` 时才加载对应模块，复制链接或刷新即可直接进入该玩具。

## 检查与发布

- `npx playwright install chromium` 安装测试浏览器，之后用 `npm test` 检查首页、响应式卡片和场景切换。测试数据只在测试浏览器中生效。
- `npm run build` 执行类型检查并构建到 `dist/`，可用 `npm run preview` 预览。
- 推送到 `main` 后，[GitHub Actions](./.github/workflows/pages.yml) 自动构建并部署到 GitHub Pages。
