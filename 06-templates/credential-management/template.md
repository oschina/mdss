# 模板规范：API 密钥与凭证治理 (credential-management)

> **对应生产原稿**：Figma 官方业务原稿 `API Keys (268:1052)`  
> **核心定位**：敏感访问密钥的全生命周期治理页面。包含开放式密钥列表、单次展示高危告警弹窗、一键复制带 1.8s 自动复位及安全勾选确认门禁。

---

## 1. 结构与区块编排 (Blocks Composition)

```text
NavShell (全局双壳布局: 顶栏 60px 居中 + 侧边栏 40px 锁定项)
  └── PageHeader (标题、访问令牌安全指南链接、唯一 Primary 创建令牌按钮)
  └── DataTableShell (开放式无边框表格: 令牌名称、密钥掩码、权限胶囊、创建时间、撤销操作)
  └── CodeSnippetBox (快速开始代码示例: cURL / Python / Node.js 选项卡切换)
  └── ApiKeyDialogModal (受控弹窗族: 创建弹窗 + Secret 仅展示一次高危警示 + 撤销确认)
```

---

## 2. 必须遵守的 3 条核心铁律

1. **[Secret 单次展示警示与勾选门禁]**：生成凭证后，Secret 必须配合 `Alert variant="destructive"` 明确提示仅展示一次；弹窗禁用遮罩点击关闭，必须用户主动勾选“我已妥善保存”方可解除；
2. **[微交互状态 1.8s 自动复位]**：点击复制 Key 后，绿色勾选图标必须限时在 1.5~2 秒内自动复位为复制图标，避免被误判为常驻状态；
3. **[敏感操作严格二次确认]**：撤销 API Key 必须使用 AlertDialog，并提供红色实色底 Destructive 确认按钮，提示此操作将立即使调用中断。

---

## 3. CLI 脚手架调用

```bash
# 复制脚手架至宿主项目
node MDSS/scripts/mdss-build.js template credential-management --scaffold src/pages/credentials

# 输出极简空间骨架 (Prompt 注入模式)
node MDSS/scripts/mdss-build.js template credential-management --skeleton
```
