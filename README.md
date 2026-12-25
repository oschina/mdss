<p align="center">
  <img src="./assets/brand/mdss-banner.svg" alt="MDSS — Stop prompting pixels. Ship on-brand UI with AI." width="100%" />
</p>

<p align="center">
  <strong>告别手调像素，让 AI 交付品牌级界面。</strong><br />
  面向 AI Agent 的产品设计系统引擎 · 零命令行一句话上手 · 4 层积木复用
</p>

<p align="center">
  <strong>简体中文</strong> | <a href="./README.en.md">English</a>
</p>

<p align="center">
  <a href="./VERSION">🏷️ v0.5.1</a> ·
  <a href="https://oschina.github.io/mdss/">🌐 产品官网与交互文档</a> ·
  <a href="https://gitee.com/oschina/mdss">🇨🇳 Gitee 仓库（国内高速）</a> ·
  <a href="https://github.com/oschina/mdss">🐙 GitHub 仓库</a> ·
  <a href="./ROADMAP.md">🗺️ 产品路线图</a>
</p>

---

## MDSS 是什么？

**MDSS 是一套面向 AI Agent 的产品设计系统引擎**——把产品的设计语言、业务积木与验收标准沉淀为 AI 读得懂、用得上的产品档案与自动质检闭环，让**设计师、产品经理、运营、开发**等不同角色，用任意 AI Agent（Codex / Claude Code / Cursor）都能零门槛、简单方便地持续产出与原产品高度同源的新页面。

> 一句话大白话：**传统设计系统是写给人查的规范书，MDSS 是写给 AI 照着做的“设计大脑 + 视觉质检员”。**

### 为什么需要 MDSS？（解决真实产品落地的 4 个死结）

- **酷炫 Demo 很容易，几十上百页像素级统一全崩了**：AI 自由发挥导致做一页像一个产品，高产能带来的是后期 QA 走查与 BUG 修复的天坑 → **MDSS 用 4 层积木复用 + 6 维自动视觉质检闭环守住一致性**。
- **产品只有线上网站，缺设计库、AI 无米下锅**：从零人工盘点建设规范费时费力费钱 → **丢一个网址，浏览器实测反向建档**。
- **哪怕有设计库和前端库，产设研也是割裂的**：PM 搓原型 → UI 重画稿 → 开发重写代码，三遍造轮子 → **零命令行 + 同一份产品档案，全角色共用可执行资产**。
- **AI 是“金鱼记忆”，调教成本无法沉淀复利**：换个新对话老毛病重犯，全量塞规范又极烧 Token → **按需注入 20 行精准上下文（压减 >95%），每次纠错沉淀为长期规则**。

---

## 30 秒零命令行上手（非程序员友好）

无需敲终端命令、无需指定产品 ID、无需在 Prompt 里罗列技术细节。打开 **Codex / Claude Code / Cursor**，直接复制一句话发送即可：

| 场景 | 直接复制发送给 Agent |
| :--- | :--- |
| **首次体验（零命令行全包）** | `先帮我把 https://gitee.com/oschina/mdss.git 拉到本地并初始化好环境，然后参考 https://example.com 建好产品档案并生成一个「服务状态监控页」，完成后给我可点击预览。` |
| **从 0 到 1（已有仓库）** | `参考 https://example.com，帮我建好产品档案并生成一个「服务状态监控页」` |
| **只从 URL 建档** | `帮我根据 https://example.com 建立产品档案` |
| **基于已有档案生成新页** | `基于 <产品ID> 档案，帮我生成一个「账单与发票管理页」` |
| **按指定技术栈输出 / 转译** | `基于 moark 档案，用 Vue 3 + Element Plus（或 React + Ant Design / Next.js / 纯 HTML）生成「账单明细页」`；或预览满意后直接说：`帮我把这页转成 React + Ant Design 代码（含配色主题配置）` |
| **不知道怎么开始？** | 直接说：`我想试用 MDSS`，Agent 会自动进入 3 步交互向导带你上手。 |
| **安全升级 MDSS** | 直接说：`帮我更新 MDSS`（自动保留你已建的产品档案与生成页面，依赖变化时自动同步）。 |

> **镜像说明**：上方默认使用 **Gitee 国内高速源**；海外或习惯使用 GitHub 的用户，将仓库地址替换为 `https://github.com/oschina/mdss.git` 即可。  
> **推荐模型配置**：因涉及三联对比图视觉自检与多步工具调用，建议在 Codex / Claude Code / Cursor 中搭配具备**多模态视觉能力的一线 Coding 模型**（如 Claude / GPT / Gemini 主力模型）使用。

---

## 5 大核心特点

1. **丢一个网址就能建档**：无需先凑齐 Figma 或设计文档，系统在真实浏览器中自动测量源站配色、字体、间距、SVG 图标、双层外框、真实的 Hover、Click 交互反馈与切换动效。
2. **4 层资产架构，全站高度同源**：按 **`Tokens → Components → Blocks → Pages`** 分层沉淀；后续每做一个新页面，自动复用同一套顶栏壳层、自绘交互组件与源站默认语言，绝不“做一页像一个产品”。
3. **一次建档，越用越省（实测省 Token 与时间）**：
   - **上下文按需加载**：全库规范约 **435 KB（~12.4 万 Tokens）**，通过确定性检索每次生页仅注入 **20 行精准上下文（~1.6 KB / ~480 Tokens）**，输入体积压缩超过 **95%**；
   - **积木直接 `import` 复用**：像含多列菜单与动效的 `ProductAppShell` 单个 Block 就有 **~69 KB（~2,000 行）**，后续生页直接一行 `import` 复用，无需 AI 每次从零重写，省掉海量输出 Token 与返工时间。
4. **自动视觉闭环，不靠人肉挑刺**：内置“静态红黄牌 + 6 维全量节点审计 + 前景分区热力 + 三联对比图自动修复循环”，漏项、色差、字号、贴边与动效由系统自己修齐后再交付。

   <p align="center">
     <img src="./docs/assets/side-by-side-appshell.jpg" alt="MDSS 实测三联对比图（源站 / 本地还原 / 像素级 Diff 高亮）" width="92%" />
     <br />
     <sub>▲ 实测产出的三联对比图：上为源站、中为 MDSS 本地还原、下为像素级 Diff 高亮，驱动 Agent 自动迭代自修</sub>
   </p>
5. **不绑平台，越用越懂你们的产品**：纯本地开放文件库，适配任意主流 Coding Agent；每次纠错沉淀成长期规则，满意页面一键入库成为官方模板，资产 100% 归团队所有。

---

## 为什么选 MDSS？（精炼对比）

| 对比对象 | 核心定位 / 常见痛点 | **MDSS 的优势** |
| :--- | :--- | :--- |
| **直接裸用 AI Agent** | 靠猜与堆长 Prompt，风格飘忽、AI 廉价感重；每页重画顶栏与组件，反复返工极耗 Token | **实测驱动 + 4 层积木复用**：按需加载 ~1.6KB 上下文、直接复用 Blocks，越用越省、越用越稳 |
| **Open Design** | 开源本地多媒介 AI 设计画布（网页/PPT/图片），主打内置名厂风格包做创意原型 | **忠实复刻自有产品基因**：不套外部名厂皮肤，从你自己的产品 URL 实测提取 4 层资产并做 6 维视觉回归 |
| **传统组件库 / Figma** | 规范写给人看，AI 读不懂也不会照做，落地仍强依赖人工写代码与走查 | **原生为 AI 可执行设计**：非程序员零命令行即可产出可点击预览与标准工程代码 |
| **平台绑定型原型工具（v0 / Bolt / Google Stitch）** | 偏通用模板风，难贴合自家产品细节；即便部分开源（如 Google Stitch）也强绑定平台账号与云端 API，难沉淀私有化多页一致性 | **纯本地开放资产，零平台绑定**：无账号与 API 绑定，纯文件库适配任意 Agent，代码与设计资产 100% 归团队私有 |

---

## 多技术栈输出适配器（`--stack`）速查

MDSS 保持 **`react-tailwind` 单一参考栈真源**，同时支持按需输出 7 大主流前端技术栈（统一注册于 `core/adapters/registry.json`）：

| Stack ID | 目标技术栈 | 自动编译主题桥接产物 | 预览与质检能力 |
| :--- | :--- | :--- | :--- |
| `react-tailwind` | React 18 + Tailwind（默认参考栈） | `generated/semantic.css` | 完整 Vite 预览 + Playwright `--verify-states` |
| `nextjs` | Next.js App Router + Tailwind | `generated/semantic.css` | 完整预览（自动注入 `next/link`、`next/image`、`next/navigation` 虚拟 alias）+ `--verify-states` |
| `html` | 原生 HTML5 + 语义 CSS + ES6 | `adapters/vanilla-tokens.css` + `shell-config.json` | 零 Vite 内置静态 HTTP 预览 + `--verify-states` |
| `vue-tailwind` | Vue 3 (`<script setup>`) + Tailwind | `semantic.css` + `adapters/shell-config.json` | 隔离缓存运行时一键预览 + Playwright `--verify-states` + 静态质检 |
| `vue-element-plus` | Vue 3 (`<script setup>`) + Element Plus | `adapters/element-plus.css`（全语义+组件变量+明暗色阶+图表色）+ `shell-config.json` | 隔离缓存运行时一键预览 + Playwright `--verify-states` + 静态质检 |
| `vue-antd` | Vue 3 (`<script setup>`) + Ant Design Vue v4 | `adapters/antd-theme.json`（全 16 组件族 Token + 图表色）+ `shell-config.json` | 隔离缓存运行时一键预览 + Playwright `--verify-states` + 静态质检 |
| `react-antd` | React 18 + Ant Design v5 | `adapters/antd-theme.json`（全 16 组件族 Token + 图表色）+ `shell-config.json` | 隔离缓存运行时一键预览 + Playwright `--verify-states` + 静态质检 |

```bash
# 1. 按需编译目标栈主题桥接与壳层配置（默认 --all 不膨胀仓库，传入 --stack 时按需生成）
node scripts/compile-pack.js --product moark --stack vue-element-plus
# 2. 按目标栈检索上下文与规范卡（也可用 --repo ../your-web 自动识别宿主技术栈）
node scripts/mdss-build.js "账单明细页" --product moark --stack react-antd --dense
# 3. 多栈严格静态质检（支持单文件或目录批量校验，自动推断或显式 --stack）
node scripts/verify-page.js output/moark/billing --product moark --stack vue-element-plus --strict
# 4. 全部 7 大栈一键编译预览 + Playwright 双视口自检（外部框架栈首次自动缓存运行时，离线可加 --no-install 降级）
node scripts/preview-page.js output/moark/billing/Page.vue --product moark --stack vue-element-plus --build --verify-states
```

> **体验约定**：非程序员默认零负担走 `react-tailwind` 出可点击预览，验收满意后可一键转译导出至 `output/<product>/<slug>/<stack>/`；开发者提供本地项目路径或 Gitee 仓库 URL 时自动识别技术栈并反向补料（支持 `--ref` / `--subpath` / `--deep` / `--sync-product`，详见 [docs/06-repo-enrichment.md](./docs/06-repo-enrichment.md) 与 [docs/03-build-and-integrate.md](./docs/03-build-and-integrate.md)）。

---

## 产品路线图速览

- **✅ 已就绪（内测可用）**：URL 一键建档、**前端仓库直连补料增强**（支持本地目录与 Gitee Remote MCP 零克隆直连，5 维提取真实组件接口/Storybook 白名单/四层 Token 解引用与 `darkTokens`/多模式路由/宿主规范指针，`official` 可信度合并保护 `human` 并产出 `driftWarnings`，`commitSha` 增量跳过与全链路自动定栈，详见 [docs/06-repo-enrichment.md](./docs/06-repo-enrichment.md)）、多技术栈输出适配器（`--stack` 覆盖 React+Tailwind / Next.js / 原生 HTML / Vue 3+Tailwind / Vue 3+Element Plus / Vue 3+Ant Design Vue / React+Ant Design 及自动主题桥接与问答引导）、登录态与鉴权后台抓取（`--cdp-url` / `--storage-state` / `--interactive-login` + 自动脱敏守卫）、源站与宿主资源智能探测与复用体系（Playwright 网络被动嗅探、图表库/Webfonts 字体/Icon Font 图标字体/视觉媒体/代码高亮与动效等垂直领域库自动识别与复用、`--repo` 宿主依赖挂载、默认轻量 `echarts/core` 封装与配色/防盗链门禁）、4 层资产体系（`Tokens → Components → Blocks → Pages`）、侧栏壳层增量挂载（`extraNavItems` / `extraNavGroups`）、6 维节点审计 + 三联图自动修复、双层框/真实 Hover & Click 交互/零依赖动效原语、自绘 `@radix-ui/react-select` 与分层 Focus、默认语言跟随源站、`--all-states` 批量提速、`--verify-states` 一键多态自检、零命令行环境自愈（`doctor.js --fix`）、版本更新提醒与一键安全升级（`update.js`）。
- **🚧 近期规划（Next）**：Figma 设计稿直连补料增强、暗色主题全自动视觉回归、内测反馈一键上报。
- **🔭 远期愿景（Later）**：跨团队设计资产市场、组件级在线微调工作台、CI/CD 生产页面视觉回归门禁。

完整路线图见 [ROADMAP.md](./ROADMAP.md)，在线产品官网与交互文档见 [https://oschina.github.io/mdss/](https://oschina.github.io/mdss/)，开源协议见 [MIT License](./LICENSE)。
