# 04. 产品建档、增量演进与版本治理

> 本篇说明如何 **5 分钟给任意新产品建档**、**后续补料改版不丢人工配置**，以及如何通过日常沉淀与版本护栏让产品档案**越用越成熟**。

---

## 一、5 分钟给任意新产品建档（不挑食，有多少给多少）

不需要等所有文档齐全，只要有一个**线上网址**，或**一句话定位 + 一个主色/预设**，即可建档开工；缺失项自动写入 `OPEN-QUESTIONS.md`，后续随时增量补齐。

### 推荐方式：一句话对 AI Agent 直接说（零门槛，无需指定 ID）
在 `MDSS/` 目录下直接使用 Codex / Claude Code / Cursor 等 AI Agent，只需一句自然语言即可自动走完“两阶段建档 + 渲染态 6 维节点审计与三联图 Auto-Repair Loop”全流程，完成后由 Agent 告知自动生成的产品 ID：

- **仅从 URL 建档**：`帮我根据 https://example.com 建立产品档案`
- **基于已有档案生成新页面**：`基于 <产品ID> 档案，帮我生成一个 Edge AI 服务状态监控页`
- **从 0 到 1 一条 Prompt 搞定（建档 + 生页）**：`参考 https://example.com，帮我建好产品档案并生成一个 Edge AI 服务状态监控页`

### 方式 1（命令行）：给一个线上网址（同源整站扫描 + 三层资产建档）
```bash
node scripts/onboard-product.js --id acme-console --name "Acme 控制台" --url "https://example.com"
```
- 默认开启 `--crawl` 同源扫描（动态详情页自动聚类抽样，可用 `--max-pages 20` 调节上限），沉淀 `source/site-map.json` 与 `source/evidence.md` 实测证据链；
- 同步提取壳层骨架（顶栏/侧栏宽度/`⌘K`）、亮暗表面灰阶、控件高度与字重上限，自动生成 `components/`、`blocks/`、`templates/` 三层档案与专属 `.storybook/`；
- 若遇登录墙或防爬限制，不报错中断，自动回退预设并将待补项记入 `OPEN-QUESTIONS.md`。

建档后即可启动该产品完全独立的 Storybook 展台：
```bash
node scripts/storybook-product.js dev acme-console -p 6007
```

### 方式 2：从零起步（3 套 B 端预设 + 品牌主色）
查看内置预设：`node scripts/onboard-product.js --list-presets`
- `enterprise-neutral`（极简企业中性风）：财务、审批、CRM、ERP；
- `high-density-pro`（高密度专业运营风）：数据中台、监控告警、工单；
- `dark-tech`（暗黑科技工作台风）：研发协同、AI 工具、开发者平台。

```bash
node scripts/onboard-product.js \
  --id finledger --name "金账通" --category b2b-console \
  --preset enterprise-neutral --primary "#059669" --trust human \
  --summary "企业财务对账结算与多级审批台账系统"
```

---

## 二、增量更新与 4 级可信度防误覆盖

每条样式都带有来源可信度标签，优先级从高到低为：

**`human`（人工拍板） > `official`（Figma / 代码库一手） > `measured`（网页实测） > `inferred`（预设推断）**

后续补交 Figma 或品牌改色时，加上 `--update` 即可：

```bash
node scripts/onboard-product.js --id finledger --update \
  --figma "https://www.figma.com/design/xxxx/FinLedger" \
  --primary "#047857"
```

合并引擎遵守 3 条保护铁律：
1. **高权补低权**：空白或 `inferred` 项由更高等级来源自动升级填补；
2. **绝不静默覆盖人工拍板**：新值与 `human` 锁定项冲突时，保留旧配置并生成 `products/<id>/CONFLICT-REVIEW.md` 变更对比确认单；
3. **显式确认覆盖**：确认采用新值时追加 `--force-override`，覆盖后自动重新编译 CSS。

---

## 三、“越用越成熟”的 4 条日常沉淀正循环

### 1. 踩坑变规矩（自动查重与冲突预警）
```bash
node scripts/evolve-pack.js add-rule --product finledger \
  --title "财务冲销红字规范" \
  --rule "负数金额必须显式保留负号并使用 text-status-danger-fg" \
  --reason "财务复核时需一眼区分正负流水"
```

### 2. 满意页面 / 区块 / 组件正式审核入库
日常生成的新页面先输出到独立交付区 `output/<产品ID>/<page-slug>/`，可用 `node scripts/preview-page.js <tsx> --product <id> --build` 生成静态预览页 `preview/index.html`，绝不未经审核污染官方档案。确认满意后按需入库（覆盖同名资产需加 `--update`；模板入库前自动过 `verify-page.js --strict` 门禁）：

```bash
# 整页入库为官方模板（自动生成 Storybook 并更新索引）
node scripts/evolve-pack.js promote-template --product finledger \
  --name reconciliation-approvals --file output/finledger/reconciliation-approvals/page.tsx \
  --desc "企业月度财务对账审批列表页" [--update]

# 业务区块入库（向下兼容 add-block）
node scripts/evolve-pack.js promote-block --product finledger \
  --name approval-timeline-card --file ./src/components/approval-timeline-card.tsx \
  --desc "财务多级审批时间轴卡片" [--update]

# 原子组件入库
node scripts/evolve-pack.js promote-component --product finledger \
  --name date-range-input --file ./src/components/date-range-input.tsx \
  --desc "支持快捷财务账期的日期区间选择器" [--update]
```
> 非程序员无需记命令，直接对 Agent 说“这页很满意，加入产品模板库”即可自动执行。

### 3. 持续丰富业务词典（杜绝 AI 编造假字段）
```bash
node scripts/evolve-pack.js add-term --product finledger \
  --term "对账批次号" \
  --meaning "月度银企对账唯一流水号，格式 RECON-202611-0042，列表中必须等宽防折行"
```

### 4. 迭代全库体检 & 跨产品晋升
```bash
node scripts/evolve-pack.js audit --all
```
一键汇总未处理的 `CONFLICT-REVIEW.md` / `OPEN-QUESTIONS.md`、待确认的 `inferred` 样式，以及在 **≥ 2 个产品**中共同出现、值得提拔进 `core/` 的高频槽位。

---

## 四、版本快照、一键回退与团队权限护栏

- **本地写前自动快照与回退**：每次执行 `evolve-pack.js` 写入命令前，自动将旧文件备份至 `products/<id>/.history/`（默认保留最近 20 份，不入 Git）并递增 `manifest.json` 语义化版本号（新增升次版本，微调升修订号）。
  ```bash
  node scripts/evolve-pack.js history --product finledger
  node scripts/evolve-pack.js rollback --product finledger [--to <snapshotId>]
  ```
  *（回退前也会先打 `pre-rollback` 快照，回退本身同样可反悔。）*
- **团队协作权限护栏**：
  - 在 `.github/CODEOWNERS` 中按产品目录指定 Owner，并开启 `main` 分支保护；
  - `.github/workflows/mdss-check.yml` 在 PR 修改 `products/**`、`core/**` 或 `scripts/**` 时自动运行全仓校验与回归测试；
  - 任意入库命令末尾加 `--propose`，脚本会自动切出 `evolve/<product>/<action>` 独立分支，供提 PR 经 Owner 审批合入。
