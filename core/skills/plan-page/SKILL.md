---
name: plan-page
description: 在写任何业务页面代码之前，先检索产品档案与通用骨架，输出一份清晰的「页面小蓝图」与用户对齐，再动工组装页面。
---

# 画页面先出小蓝图技能 (`plan-page`)

## 核心原则
**先对方案，再写代码。** 避免一口气写完 500 行才发现骨架选错、字段编造或漏了空状态。

## 执行步骤
0. **若目标产品尚未建档（从 0 到 1 直接生页场景）**：
   - 采用**轻量极速建档**：运行阶段 1 建基获得完整底座（`Foundations + BrandLogo + ProductIcons + Motion + AppShell + Footer`），阶段 2 仅按需抽象与本页面强相关的区块，跳过无关营销长页区块，再直接进入下方步骤 1。
1. **调用单入口检索**：
   ```bash
   node scripts/mdss-build.js "<页面需求>" --product <product-id> --dense
   ```
2. **读取产品上下文与诀窍卡**：
   - 读取 `products/<id>/domain.md`（真实业务术语与字段）与 `products/<id>/rules.md`（专属规矩）；
   - 读取工具推荐的 `core/craft/*.md` 做页诀窍卡；
   - 若返回 `dynamic-skeleton`，同时阅读对应的 `core/archetypes/<id>.md` 骨架规范。
3. **按 `core/schemas/blueprint.schema.json` 输出精简页面小蓝图**：
   - 页面目标与选用的页面骨架；
   - 页面唯一主按钮（Primary）是什么、放在哪；
   - 核心业务区域与真实字段清单；
   - 四态与窄屏策略（正常 / 加载骨架屏 / 空状态 / 报错重试 / `< lg` 窄屏表现）。
4. **用户确认后再生成代码（严格产出物隔离 + 语言跟随源站 + 复用官方壳层与图标资产 + 零门槛预览）**：
   - **默认界面语言跟随源站**：页面所有可见 UI 文案（标题、导航、按钮、表头、状态、提示）默认严格遵循 `products/<id>/manifest.json` 中的 `defaultLocale`（即参考 URL 源站语言，如 `en` 则全页英文），保持与 `ProductAppShell` 壳层 100% 一致；仅当用户明确要求其他语言（如“做成中文版”）时才覆盖（质检时可追加 `--locale zh-CN` 豁免）；
   - **强制沿用源站真实壳层与页脚**：若产品档案已提供 `products/<id>/blocks/app-shell.tsx`（`ProductAppShell`），页面必须直接复用 `<ProductAppShell>`：
     - 对于 `top-only`（纯顶栏）产品档案，**默认零覆写沿用源站真实主导航、右上角操作区与内置 `<ProductFooter />`**，**严禁**传入自定义 `navGroups` / `navItems` / `headerActions` 覆盖源站顶栏，**严禁**传 `showFooter={false}` 或手写 `<ProductFooter groups={[]} />` 替换源站页脚；页内锚点或二级导航放在正文区；
     - 对于侧边栏（`top-and-side` / `sidebar-only-compact`）产品档案，需要新增侧栏菜单时在保留源站导航基础上通过 `navGroups` 追加扩展，**严禁绕过 `ProductAppShell` 手拼 `<aside>`**；
   - **优先复用产品组件与语义 Token**：优先复用 `products/<id>/components/` 中已有的组件（如 `ProductDialog` / `ProductSelect` / `ProductButton`），避免直接引入 `@radix-ui/react-*` 重写或在同目录另写大量硬编码像素的独立 `.css` 绕过语义系统；
   - 页面主容器宽度优先使用 `max-w-container`（绑定 `--container-max-width`），品牌与业务矢量图标优先复用 `products/<id>/components/product-icons.tsx` 中的 `<ProductIcon name="..." />`，避免硬编码 `max-w-6xl` 或用通用图标替代源站专属图标；
   - 新生成的页面必须写入 `output/<product-id>/<page-slug>/page.tsx`（或用户指定的业务工程目录），**严禁未经用户审核直接写入 `products/<id>/templates/`、`stories/` 或修改 `products/<id>/blocks/`**；
   - 生成完代码后，自动运行静态严格门禁与一键编译多态自检（无需手写临时浏览器脚本）：
     ```bash
     node scripts/verify-page.js output/<product-id>/<page-slug>/page.tsx --product <product-id> --strict
     node scripts/preview-page.js output/<product-id>/<page-slug>/page.tsx --product <product-id> --build --verify-states
     ```
   - 审阅自检产出的 `desktop.png` / `mobile.png` 与 `qa-report.json`（确认零报错、无悬浮条污染、桌面/移动端零水平溢出），将源码路径与可直接打开的静态预览页 `output/<product-id>/<page-slug>/preview/index.html` 一并交付给用户；
   - **验收后沉淀**：仅当用户验收满意并明确确认时，才通过 `node scripts/evolve-pack.js promote-template|promote-block|promote-component [--update]` 正式沉淀进 `products/<id>/` 官方档案库。
   - 若复用现成模板，优先用 `--scaffold <dir> --bundle --product <id>` 一键带走全部依赖组件与产品配色。
