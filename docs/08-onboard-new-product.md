# 08. 5 分钟给任意新产品建档（阶段 2 多角色建档指南）

> **适合谁读**：产品经理 (PM)、UI/UX 设计师、业务运营、前端/全栈开发。  
> **核心目标**：以后拿到任何一个新的 B 端后台、SaaS 或 AI 工具，**不用等所有完美文档齐全**，哪怕只有一个网址、一张主色值或一句话介绍，5 分钟就能建出专属产品档案包，让 AI 立刻按这个产品的气质画页面。

---

## 一、四个岗位分别准备什么？（有多少给多少，绝不卡脖子）

| 岗位 | 最少给什么就能开工？ | 以后有空再补什么？ |
|---|---|---|
| **产品经理 (PM)** | 一句话产品定位 + 要做的页面目标 | 把真实业务名词、状态流转补进 `domain.md` |
| **UI / UX 设计师** | 挑一套最像的视觉预设，或给一个品牌主色（如 `#059669`） | 补 Figma 链接、精确字体、暗色细节，并用 `--trust human` 锁定 |
| **业务运营** | 常用的价格/金额写法与真实文案例子 | 明确营销标签（HOT/推荐）与系统状态的边界 |
| **前端 / 全栈开发** | 如果产品已有线上页面，直接丢一个 **URL 网址** | 跑建档命令、用 `--bundle` 一键打包组件与配色进业务工程 |

---

## 二、3 种最常见的建档方式（直接抄命令）

### 方式 1：只有一个线上网址（同源整站扫描 + 三层资产建档）
```bash
node scripts/onboard-product.js --id acme-console --name "Acme 控制台" --url "https://example.com"
```
- 工具不仅抓入口页，还会**自动发现并扫描同源站内所有代表页面**（默认 `--crawl` 开启，对 `/contracts/CT-1021` 这类动态详情页自动聚类抽样，支持 `--max-pages 20` 调节上限），把整站路由与组件特征落盘为 `source/site-map.json` 与 `source/evidence.md`。
- 同步提取**壳层骨架（有无顶栏、侧栏宽度、`⌘K` 搜索）**、**亮/暗全套表面灰阶与细线边框**、**控件高度与字重上限**，并自动在 `products/<id>/` 下建齐 **`components/`、`blocks/`、`templates/` 三层档案**与专属 **`.storybook/` 展台配置**。
- 如果遇到登录墙或防爬限制，**绝不会硬绕或报错中断**，而是自动回退到预设兜底，并在 `OPEN-QUESTIONS.md` 里告诉你哪一项需要人工补一下。

建档完成后，可以直接启动该产品完全独立的 Storybook 展台（绝不与其他产品串味）：
```bash
node scripts/storybook-product.js dev acme-console -p 6007
```

### 方式 2：从零起步（挑一套 B 端视觉预设 + 给品牌主色）
先看一眼内置的 3 套专业 B 端预设：
```bash
node scripts/onboard-product.js --list-presets
```
- `enterprise-neutral`（极简企业中性风）：适合财务、审批、CRM、ERP；
- `high-density-pro`（高密度专业运营风）：适合数据中台、监控告警、工单；
- `dark-tech`（暗黑科技工作台风）：适合研发协同、AI 工具、开发者平台。

选好后一条命令建档（以实战样板「金账通」为例）：
```bash
node scripts/onboard-product.js \
  --id finledger \
  --name "金账通" \
  --category b2b-console \
  --preset enterprise-neutral \
  --primary "#059669" \
  --trust human \
  --summary "企业财务对账结算与多级审批台账系统"
```

### 方式 3：建完档怎么看还有哪些项没确定？
如果当时资料不全，工具会自动生成 `products/<产品名>/OPEN-QUESTIONS.md`，按岗位列出 1~3 条最关键的待确认项。**不影响你马上开始画页面**，等产品或设计师确认后随时增量补进去即可。

---

## 三、建完档立刻画页面 + 一键打包带走

1. **先让 AI 查档案并出页面小蓝图**：
   ```bash
   node scripts/mdss-build.js "财务对账审批列表页" --product finledger --dense
   ```
2. **需要把现成模板连同用到的按钮、表格、配色一起带走时**（加上 `--bundle`）：
   ```bash
   node scripts/mdss-build.js template billing-invoices --scaffold ../my-finledger-app/src/demo --bundle --product finledger
   ```
   工具会自动递归找出这个页面用到的全部 Blocks、UI 组件、工具函数以及 `finledger` 编译好的翡翠绿主题 CSS，并生成 `bundle-manifest.json` 告诉你缺哪些 npm 包，真正做到**拿过去就能跑**。
