# 玩具箱

[打开玩具箱](https://cygra.github.io/san-no-omocha/)，在浏览器里体验三维互动玩具和小实验。

点选首页卡片，画面就会铺满浏览器窗口。点右上角的小房子可以回首页，旁边的图标会在新标签页打开代码仓库。复制当前网址，就能把这个玩具直接分享给朋友。

## [海上拖曳伞](https://cygra.github.io/san-no-omocha/#/parasail)

从单人拖曳伞上俯瞰快艇和海面。抬头看伞，回头找小岛，向左或向右看还能带着快艇转弯。

- **环顾四周**　用鼠标或手指拖动画面，松开后保持视角。想用键盘操作，先点一下画面，再按方向键。
- **视角回正**　双击画面、按空格键，或点右下角的准星，视线就会回到快艇上。
- **靠近小岛**　向侧面看，让快艇转弯。船头对准小岛时回正视角，就能直驶过去。快到岸边时，快艇会自动转弯绕开浅滩。
- **进入全屏**　如果浏览器支持，点右下角的全屏按钮可以隐藏浏览器工具栏。再点一次即可退出。

快艇、伞具、小岛和动态海面都由[场景代码](./src/toys/parasail/)生成。天空取自谢尔盖·马伊博罗达和贾罗德·格斯特的[《向日葵》纯天空全景图](https://polyhaven.com/a/sunflowers_puresky)。原图以 [CC0](https://creativecommons.org/publicdomain/zero/1.0/deed.zh-hans) 发布，本站截取了上半球并压缩为 `WebP` 图片。

<!-- 天空素材原始署名：Sunflowers (Pure Sky) / Sergej Majboroda, Jarod Guest / Poly Haven / CC0 -->

## 本地开发

使用 `Node.js` 20 或更高版本，在项目目录中运行以下命令。

```sh
npm ci
npm run dev
```

## 添加玩具

1. 为玩具取一个唯一的短名，可使用小写英文字母、数字和连字符。用它替换下文的 `<id>`。
2. 在 `src/toys/<id>/` 下创建入口文件 `index.ts` 和缩略图 `cover.webp`。缩略图建议使用 16∶10 的比例，例如 960 × 600 像素。
3. 在[玩具列表](./src/toys/index.ts)中导入缩略图，把下面的对象加入 `toys` 数组。数组顺序就是首页的展示顺序。

   ```ts
   import cover from './<id>/cover.webp'

   // 添加到玩具列表的对象
   {
     id: '<id>',
     title: '玩具名称',
     description: '一句话介绍玩法',
     thumbnail: cover,
     load: () => import('./<id>/index'),
   }
   ```

4. 在入口文件中默认导出一个函数，把玩具添加到传入的全屏容器里，保留已有的导航。函数返回的清理方法会在离开页面时执行。[场景初始化函数](./src/stage.ts)会创建场景、透视相机和自动适配窗口大小的渲染器。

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

首页只展示卡片。打开 `#/<id>` 时才会加载对应的场景模块并创建图形渲染环境。

## 检查与发布

- 首次测试前，运行 `npx playwright install chromium` 安装测试浏览器。运行 `npm test` 检查首页布局、全屏画布、导航和玩具交互。
- 运行 `npm run build` 检查类型并构建到 `dist/` 目录，运行 `npm run preview` 预览构建结果。
- 推送到 `main` 分支后，[发布流程](./.github/workflows/pages.yml)会自动构建并更新[线上站点](https://cygra.github.io/san-no-omocha/)。
