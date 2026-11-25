# 09. 产品包增量更新与“越用越成熟”手册（阶段 2 演进指南）

> **适合谁读**：产品经理 (PM)、UI/UX 设计师、业务运营、前端/全栈开发。  
> **核心解决两个高频痛点**：  
> 1. 刚开始只给了一个网址，后来补了 Figma 或品牌改版换色，**怎么更新才不会把之前手工调好的配置冲掉？**  
> 2. 平时让 AI 画页面经常反复纠错，**怎么让它记住规矩、越画越稳、越用越像团队老员工？**

---

## 一、后续补交新资料或改版了怎么办？（4 级可信度防误覆盖）

我们给档案包里的每一条样式都贴上了“来源可信度标签”，从高到低分 4 级：

| 级别 | 标签 | 代表什么 |
|---|---|---|
| **最高** | `human`（人工拍板） | 设计师/产品/开发明确手工定下来的规矩和色值 |
| **第 2 级** | `official`（官方一手） | 来自正式 Figma 设计稿或现有前端代码库 |
| **第 3 级** | `measured`（网页实测） | 从线上网址自动抓取测量出来的颜色与字体 |
| **最低** | `inferred`（临时推断） | 资料不全时，系统先用预设兜底的临时方案 |

### 增量更新只需加一个 `--update` 参数：
```bash
# 例：设计师后来给了 Figma 链接和微调后的品牌色
node scripts/onboard-product.js --id finledger --update \
  --figma "https://www.figma.com/design/xxxx/FinLedger" \
  --primary "#047857"
```

更新时系统严格遵守 3 条保护铁律：
1. **高权补低权**：原来是空白或 `inferred`（预设猜的），新来的是 `measured` / `official` / `human` → **自动升级填补**；
2. **绝不偷偷覆盖“人工拍板”**：如果新资料和你之前 `human` 锁定的主色冲突 → **保留你的旧配置不动**，同时自动生成 `products/<id>/CONFLICT-REVIEW.md`（《变更对比确认单》），把旧值和新值并排摆给你看；
3. **确认覆盖 & 随时回退**：确认要改用新色时，加 `--force-override` 即可覆盖并自动重新编译 CSS；所有档案都是纯文本文件，跟着 Git 走版本记录，随时一键回退。

---

## 二、“越用越成熟”的 4 条日常正循环

### 1. 踩坑变规矩（产品 / 设计 / 运营 / 开发都能提）
验收页面时发现 AI 画错了一处习惯（比如“财务冲销负数必须用红色并保留负号”），修完当前页面后，顺手沉淀成永久规矩：
```bash
node scripts/evolve-pack.js add-rule \
  --product finledger \
  --title "财务冲销红字规范" \
  --rule "负数金额必须显式保留负号并使用 text-status-danger-fg" \
  --reason "财务复核时需一眼区分正负流水"
```
- 写入前会自动**查重**，如果跟旧规矩主题重叠（如都写了侧栏或主按钮），还会提前预警防前后打架。

### 2. 好模块进积木箱（开发沉淀复用）
画出一个大家都夸好用的专属业务卡片或审批面板，一键收藏进产品积木箱并登记索引：
```bash
node scripts/evolve-pack.js add-block \
  --product finledger \
  --name approval-timeline-card \
  --source ./src/components/approval-timeline-card.tsx \
  --summary "财务多级审批时间轴卡片"
```

### 3. 业务词典越养越懂行（PM / 运营日常补充）
遇到新的核心业务概念或状态流转，一句命令补进 `domain.md`，AI 下次就不会乱造假字段：
```bash
node scripts/evolve-pack.js add-term \
  --product finledger \
  --term "对账批次号" \
  --meaning "月度银企对账唯一流水号，格式 RECON-202611-0042，列表中必须等宽防折行"
```

### 4. 定期一键体检 & 跨产品经验晋升
每个迭代结束跑一次全库体检：
```bash
node scripts/evolve-pack.js audit --all
```
它会一次性告诉你：
- 哪些产品还有未处理的冲突单（`CONFLICT-REVIEW.md`）或待确认清单（`OPEN-QUESTIONS.md`）；
- 哪些产品还有较多 `inferred` 临时推断样式待设计师确认；
- 哪些私有样式槽位已经在 **2 个及以上不同产品**里共同出现，值得提拔进通用底座 `core/` 让所有新产品一起受益！
