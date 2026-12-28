# 饭团卡路里

> 把饭给猫看一眼，热量就记好了。

[**在线使用（免费，无需注册）**](https://junci003.github.io/fantuan-calorie/) · 本地优先 · 照片不上传 · 可安装 PWA

![饭团卡路里首页](docs/home-desktop.png)

一个给中餐日常用的卡路里小本子：拍一张餐盘照，本机视觉模型先给出几个候选菜名，你确认是哪道、把份量调到大概，趴在盘沿上的小猫「饭团」会记下这一餐，再补一句不评判你的点评。也可以直接搜索 74 种常见中餐、外卖、饮料和水果。

它不是医疗或营养建议，不需要注册、API Key 或自建后端。照片只在浏览器里读，不上传、不保存；记录存在这台设备的 `localStorage` 里，可随时导出 JSON。

## 现在能做什么

- **拍照识图（Beta）**：从相册选图或拍照 → 本机识图 → 三个候选菜名 → 点击确认。可随时退回搜菜名；猫、人、屏幕、文档等非食物图片会被婉拒。
- **直接搜索**：74 种常见食物，别名搜索、分类筛选；份量按 0.5 份步进增减；一键把常吃的菜加入确认页。
- **猫的记账反馈**：每餐按搭配生成一句「饭团说」，不评价身材、不指责；保存后首页形象会换表情。
- **今日与账本**：今日剩余 / 已记 / 目标、蛋白质 / 碳水 / 脂肪、近 7 天柱状图与目标线、按日账本、单餐删除。
- **目标与备份**：每日目标 ±50 调节与快捷档位；JSON 导出、带校验的导入（会跳过未知食物并报告）；清空前确认。
- **PWA**：可添加到主屏幕；首次加载后离线可打开并继续记账；服务工具有哈希资源预缓存。首次识图需联网下载约 40 MB 的模型与运行时，之后由浏览器缓存。
- **隐私与合规文案**：照片不上传；应用内提供热量估算免责声明、模型归属和许可说明。

| 首页（手机） | 识图候选（手机） | 确认一餐（手机） |
| --- | --- | --- |
| ![手机首页](docs/home-mobile.png) | ![识图候选](docs/recognize-mobile.png) | ![确认一餐](docs/confirm-mobile.png) |

![账本](docs/diary-desktop.png)

## 实测与质量证据（2026-12-28）

- **Playwright E2E：6/6 通过**
  - 手动记账全链路：搜索 → 加菜 → 调份量 → 改餐次 → 保存 → 刷新持久化 → 账本 → 取消/确认删除
  - 320px 宽度下跨首页、账本、我的、记一餐弹层无横向溢出
  - 目标调整、导出、损坏文件不破坏现态、合法导入、清空全部
  - 真实照片识图（麻婆豆腐，命中候选）并保存；猫照片被拒识并回退到搜索
  - Service Worker 预缓存、manifest/图标可读；断网重载后继续记一餐
- **识图抽样（`scripts/benchmark-vision.mjs`）**：18 张来自 Pexels / Unsplash 的公开照片（17 张食物 + 1 张猫），Top-1 **13/18**，Top-3 **15/18**（食物图 Top-1 12/17，Top-3 14/17）。判定按人工允许的相近答案（如红烧牛肉面/清汤面、清炒西兰花/小炒黄牛肉）计。**这是小样本冒烟，不是真实中餐准确率承诺**；混合菜、包子这类菜仍会认错，所以产品固定给出三个候选并允许随时改搜。
- **第一版构建时踩到的坑**：`Xenova/mobileclip_s0` 的 q8 导出在我们这里出现了严重退化（猫照片最高分成了「汉堡」），因此改用 fp16 视觉塔；标签向量由 fp16 文本塔离线预计算，取多提示词的最大相似度。运行时载荷约 40 MB（未压缩），不用 260 MB 的完整模型。
- 页面无外部 CDN、无字体 CDN、无分析脚本、无 Cookie；模型、字体与界面全部同源或系统字体，离线壳可独立工作。

> 说明：离线测试覆盖应用壳与手动记账；首次识图、清理浏览器缓存后重新下载模型、模型在线更新仍需联网。

## 本地运行

```bash
npm install
npm run dev            # http://127.0.0.1:5173/
npm run build          # tsc --noEmit && vite build
npm run preview        # http://127.0.0.1:4317/
```

本仓库已包含部署所需的视觉模型与 ONNX Runtime WASM（约 37 MB）。若要重新拉取模型或重建标签向量：

```bash
npm run fetch:models       # 从 hf-mirror 下载 fp16 模型到 public/ 与 .model-cache/
npm run build:labels       # 需要 .model-cache/ 中已下载 text_model_fp16.onnx
```

测试与基准：

```bash
npm run fetch:fixtures     # QA 照片，仅本地使用，已被 .gitignore 忽略
npm run test:e2e           # 需要本机 Chrome（Playwright channel=chrome）
npm run benchmark          # 生成 qa/vision-benchmark.json
npm run qa:screens         # 需要先启动 preview；重拍 docs/ 同款截图到 qa/screenshots/
```

## 项目结构

```
src/
  main.ts              页面、弹层、事件、本地存储交互
  data.ts              74 种食物营养表、餐次与猫点评规则
  store.ts             状态规范化、localStorage、导入导出校验
  cat.ts               饭团 SVG（含表情与动画）
  icons.ts             内联图标
  vision.worker.ts     Web Worker 中的移动端 CLIP 视觉塔
  visionLabels.json    50 组标签、98 条英文提示词
  labelEmbeddings.json 离线预计算后的标签向量
  style.css            设计令牌、响应式布局与动效
public/
  sw.js                离线壳 Service Worker（预缓存 + 网络优先导航）
  manifest.webmanifest / icons / favicon.svg / og-image
  models/mobileclip_s0 视觉塔、分词器与许可
  ort/                 ONNX Runtime WASM
scripts/               模型下载、标签向量、图标、基准与 QA
tests/app.spec.ts      Playwright E2E
launch/                可直接使用的发布文案与上线现实检验
```

## 已知边界（v0.1.0）

- **识图是 Beta**：仅内置 50 组标签（44 种可识别的菜/饮品/水果 + 6 组非食物拒识），不是通用中餐识别；复杂拼盘、混合菜需要「再加一道」。首次下载约 40 MB，低端机首次推理可能较慢。
- **食物库只有 74 种**：没有自定义食物、条码扫描、称重或餐食编辑；录错当前只能删除后重录。
- **纯本机**：无账号、无云同步、无多设备同步、无社交；清缓存或换设备前需导出 JSON。
- **无支付、无广告、无任何收入保证**：当前是免费工具，不收集邮箱，也不存在收款入口。收入方案见 [launch/03-上线与收入现实检验.md](launch/03-上线与收入现实检验.md)。
- **部署在中国大陆的可用性**：当前托管在 GitHub Pages，中国大陆部分网络可能缓慢或无法访问。若要认真做国内投放，需要自有域名、ICP 备案与更稳定的托管（或境内小程序主体）；这一步尚未完成。
- 热量与营养均为估算，不能替代医生或营养师；详见应用内「关于热量数字」。

## 发布与推广材料

- [小红书成稿 3 篇（含 8 个备选选题、封面文案、首评、合规自查）](launch/01-小红书-3篇.md)
- [即刻 / 朋友圈 / GitHub Release / 英文社区文案](launch/02-其他渠道发布文案.md)
- [上线记录、证据与「明早一百万」的现实检验](launch/03-上线与收入现实检验.md)
- [实际发布记录：2026-12-28 小红书「毛孩子画像馆」首篇图文（含链接、首评与截图）](launch/04-实际发布记录.md)

## 许可

- 应用代码：MIT（见 [LICENSE](LICENSE)）。
- 视觉模型：Apple ML-MobileCLIP / Xenova 转换，许可见 `public/models/mobileclip_s0/LICENSE`。
- 第三方组件与 QA 照片声明：[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 「饭团」角色与界面为本项目原创；不模仿任何受版权保护的现有 IP。
