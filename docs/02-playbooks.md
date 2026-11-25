# 02. 多角色上手实操秘籍 (Role-Based Playbooks)

> MDSS 绝不仅是前端工程师的组件仓库。  
> 无论你是**产品经理**、**UI/UX 设计师**、**业务运营**还是**前端开发**，下面为你提供跨产品通用的分步实操指南。  
> *（如需查阅 MoArk 0 号产品的专属双 Figma 源与像素尺寸，请移步 `products/moark/docs/moark-playbook.md`。）*

---

## ⚡ 核心前置：先让 AI Agent 认识你的产品档案

### 方式 A：本地编程工具（Cursor / Claude Code / Antigravity / Windsurf，最省心）
- **静态规则挂载**（推荐）：在目标工程里跑一条命令，自动生成 `AGENTS.md`、`.cursor/rules/mdss.mdc` 与 `.agents/skills/mdss/SKILL.md`：
  ```bash
  node /path/to/MDSS/scripts/init-agent.js --agent modern --product <产品ID> --target ./
  ```
- **MCP 动态接入**（更顺手）：在客户端 MCP 配置里挂载 `MDSS/scripts/mcp-server.js`（详见第 10 篇），AI 即可直接调用建蓝图、自动质检、沉淀规矩与老项目扫描工具。

### 方式 B：网页端 AI / 纯聊天窗口（适合 PM / 设计师 / 运营临时出图）
把以下通用唤醒令复制发给 AI（把 `<产品名>` 和 `<主色>` 换成你的产品即可）：

```text
你现在是遵循 MDSS (MoArk Design System and Skills for AI Agents & Teams) 通用 B 端规范的界面专家。
请为我设计「<产品名>」的页面，严格遵守以下底线：
1. 单页唯一 Primary 主按钮：整页只允许 1 个实心主按钮，搜索栏和空状态严禁放主按钮；
2. 数值与金额等宽靠右：表格和卡片中的金额、配额、计数统一等宽字体右对齐，单行防折行；
3. 严禁 AI 廉价感：禁止紫蓝/蓝青双色渐变、禁止拿 Emoji 充当图标、禁止编造假指标或 Lorem 占位词；
4. 四态完整：数据列表/卡片网格必须给出正常态、1:1 骨架屏加载态、带次要重置按钮的空状态和窄屏自适应方案；
5. 语义变量优先：一律使用当前产品档案的语义配色（主色：<主色>），不硬写杂乱色阶。

请先给我输出一份简短的「页面小蓝图」（页面骨架、唯一主按钮、核心真实字段、四态策略），我确认后再写代码。
```

---

## 👩‍💼 1. 产品经理篇 (PM)

### 标准 3 步出高保真页面
1. **确认有没有建档**：运行 `node scripts/mdss-build.js --list-products`（或让开发/AI 帮你查）。没有的话，给一个网址或一句话，5 分钟建出产品档案（见第 08 篇）；
2. **用填空公式提需求（先看小蓝图，再写代码）**：
   ```text
   请基于产品档案 <产品ID>，先用 mdss-build.js 查匹配骨架并给我输出页面小蓝图：
   1. 页面目标：【例如：企业财务对账审批列表页】；
   2. 唯一主按钮：【例如：发起月度对账】；
   3. 真实业务字段：【例如：对账批次号、所属主体、账单总额、审批状态、创建时间】；
   4. 需要覆盖的边界状态：加载骨架屏、筛选无结果空状态、窄屏滚动。
   ```
3. **验收纠错顺手沉淀**：发现 AI 画错产品习惯，让它顺手用 `evolve-pack.js add-rule` 记进 `products/<产品ID>/rules.md`，以后全团队做这个产品都不会再犯。

---

## 🎨 2. UI / UX 设计师篇 (Designers)

1. **改品牌色不再翻组件代码**：所有产品配色统一收敛在 `products/<产品ID>/tokens.json`（必填招牌 / 通用默认 / 可选细分 / 产品私房四层）。改完色值跑一次 `node scripts/compile-pack.js --product <产品ID>`，亮暗双主题 CSS 自动同步更新。
2. **把你拍板的细节锁死防误覆盖**：用 `--trust human` 锁定的主色、字体与圆角，以后哪怕有人重新抓线上网址或导新稿，系统也**绝不偷偷覆盖**，而是生成 `CONFLICT-REVIEW.md` 对比单交给你拍板。
3. **用自动质检帮自己把关**：让开发/AI 交付前先跑 `verify-page.js`，把硬编码色阶、幽灵变量、多主按钮先清零，设计师只把精力花在真正需要审美判断的 20% 细节上。

---

## 📢 3. 运营与业务人员篇 (Operations)

1. **守住「营销标签」与「系统状态」两条红线**：
   - 商业导流标签（`HOT`、`推荐`、`限时免费`）统一走营销语义（`promo-*`）；
   - 系统生命周期（`生效中`、`审批中`、`异常`、`已停用`）统一走状态语义（`status-success / warning / info / danger / neutral`），绝不混用。
2. **把真实业务词典喂给 AI**：用 `evolve-pack.js add-term` 把真实名词、单位写法（如千分位+两位小数 `¥ 12,450.00`）和真实状态流写进 `products/<产品ID>/domain.md`，彻底杜绝 AI 编造假文案。

---

## 💻 4. 前端与全栈工程师篇 (Developers)

### 新项目（从零出可运行页面）3 步流
```bash
# 1. 检索产品档案与推荐骨架/模板
node scripts/mdss-build.js "审批台账列表页" --product finledger --dense

# 2. 需要现成模板时，一键打包模板 + 递归依赖组件 + 产品配色
node scripts/mdss-build.js template billing-invoices --scaffold ./src/pages/reconcile --bundle --product finledger

# 3. 写完页面后运行自动质检（P0 红牌阻断）
node scripts/verify-page.js ./src/pages/reconcile --product finledger
```

### 老项目（已有 React / Vue / AntD / Element 仓库）2 步流
```bash
# 1. 扫描老项目技术栈、CSS 变量与已有组件，生成 .design-pack/
node scripts/scan-repo.js --repo ../your-existing-app --emit-pack

# 2. 挂载现代 AI 规则文件
node scripts/init-agent.js --agent modern --target ../your-existing-app
```
