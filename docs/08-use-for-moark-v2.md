# 08. 用新版给 MoArk 画页面（含“没现成模板怎么办”）

> **适合谁读**：产品经理 (PM)、UI/UX 设计师、业务运营、前端/全栈开发。  
> **核心变化**：现在支持按 `--product moark` 指定产品档案，而且遇到“档案里没有现成页面”的新需求时，工具再也不会一本正经乱推荐无关页面，而是老实切到「通用底座动态骨架组合」。

---

## 一、场景 1：画 MoArk 已有同类页面（命中现成模板）

比如你要给 MoArk 做一个**「模型广场」**或**「API 密钥与权限弹窗」**：

### 1. 给 AI 的一句话指令（PM / 设计师 / 运营直接复制）
> “请先执行 `node scripts/mdss-build.js "模型广场" --product moark --dense`，读取 `products/moark/rules.md` 和推荐的 `core/craft/` 诀窍卡，先给我列一份页面小蓝图，确认后再写页面代码。”

### 2. 开发 / AI 在命令行里会看到什么
```bash
node scripts/mdss-build.js "模型广场" --product moark --dense
```
输出严格控制在 35 行以内，直接告诉 AI：
- **命中切片**：`available-models`（置信度 90%+）+ 脚手架源码路径；
- **产品档案**：`products/moark/`（编译好的 CSS 与专属规矩路径）；
- **按需诀窍卡**：`core/craft/b2b-density.md`、`anti-ai-slop.md`、`async-states.md`；
- **不可妥协的 3 条铁律**：唯一 Primary 按钮、金额等宽右对齐、40px 侧栏锁定。

---

## 二、场景 2：画 MoArk 档案里还没有的新页面（动态骨架兜底）

以前如果你问工具“帮我做一个 **SaaS 协作文档编辑器**”或“**AI 对话助手工作台**”，旧版搜索会把英文切碎，以 90%+ 信心硬推荐一个毫无关系的 MoArk 算力统计页。

**阶段 1 修复后的真实表现**：

```bash
node scripts/mdss-build.js "SaaS 协作文档编辑器" --product moark --dense
```

工具现在会**老实承认没找到现成页面**（`Mode: dynamic-skeleton | 0%`），并自动给出合理组装方案：
1. **推荐通用骨架**：`多栏协作工作台骨架 (workspace-split)`
   - 区域划分：左侧目录/文档树（可折叠） → 顶部标题与协作者状态栏 → 中间主内容编辑画布 → 右侧评论/属性/历史抽屉；
2. **先出页面小蓝图**：按 `core/schemas/blueprint.schema.json` 先跟你对齐页面区域、真实字段、唯一主按钮、加载/空/报错/窄屏 4 态；
3. **继续沿用当前产品视觉**：套用 `products/moark/generated/semantic.css` 的品牌色和字体，同时加载 `core/craft/` 的通用 B 端做页手艺。

同样，输入不同类型的新需求，都会自动匹配对应通用骨架：
- “AI 对话助手工作台” → 自动推荐 **AI 对话与流式工作台骨架 (`ai-chat-workbench`)**
- “企业入驻审批多步表单向导” → 自动推荐 **多步配置与向导表单骨架 (`multi-step-form`)**
- “客户工单台账列表” → 自动推荐 **数据列表与主从详情骨架 (`list-detail`)**

---

## 三、四个角色协同走完一个新页面的标准 4 步

| 步骤 | 主导角色 | 做什么（大白话） |
|---|---|---|
| **第 1 步：提需求定档案** | 产品经理 / 运营 | 说清楚“用哪个产品档案（如 `moark`）+ 要画什么页面 + 真实业务字段有哪些”，不用手写代码 |
| **第 2 步：对一遍小蓝图** | PM + 设计师 | 让 AI 先输出页面小蓝图（骨架、唯一主按钮、加载/空/报错/窄屏策略），确认方向没错再动工 |
| **第 3 步：组装并跑体检** | 开发 + AI | AI 组装页面后，跑全仓体检 `python3 scripts/validate-mdss.py` 与 `npx tsc --noEmit`，确保 0 报错 |
| **第 4 步：纠错变规矩** | 全员 | 如果发现某条细节总画错，顺手把这条规矩记进 `products/moark/rules.md`，下次全员生效 |

---

## 四、给其他项目一键挂载新版 AI 规则（开发速查）

阶段 1 新增了 3 种现代主流 AI 规则格式，且**绝对不会写入本机绝对路径**：

```bash
# 仅生成现代标准 3 件套（AGENTS.md + .cursor/rules/mdss.mdc + .agents/skills/mdss/SKILL.md）
node scripts/init-agent.js --agent modern --product moark --target ../your-project

# 一次性生成经典 4 件套 + 现代 3 件套（共 7 个文件，保护你原有的私有规则）
node scripts/init-agent.js --agent full --product moark --target ../your-project

# 先演练看看会改哪些文件（不写盘）
node scripts/init-agent.js --agent modern --product moark --target ../your-project --dry-run
```
