# MoArk 0 号产品专属使用指南 (MoArk Playbook)

> **归属说明**：本文件属于 **MoArk（模力方舟）** 产品专属文档（位于 `products/moark/docs/`），记录 MoArk 独有的 Figma 双知识源、三大黄金尺寸、营销与状态标签规范及页面生成实操。通用多产品能力请查阅仓库根目录 [docs/README.md](../../../docs/README.md)。

---

## 一、MoArk 官方双 Figma 知识源（设计师与开发必看）

1. **基准设计系统 (`lSA7p2jnDxwymLKJC2AKX4`)** —— 零件加工厂：包含基础色板、字体层级、4px 间距阶梯、原子组件与运行状态角标。
2. **生产业务原稿 (`6AExmD4DmJ0I8gHjfvQDri`)** —— 真实交付现场：包含工作台总览、可用模型广场、Token 资源包明细、API 密钥管理等真实控制台切片。

### MoArk 三大黄金尺寸
- **顶栏高度**：严格锁定 **60px**（主航道绝对水平居中）；右侧搜索/通知/工单按钮为 **40×40px 正圆形 (`rounded-full`)**。
- **侧边栏条目**：总宽 272px，单项高度严格锁定 **40px (`h-10 px-3 py-2`)**，选中态采用中性浅底加粗字（`bg-muted text-foreground font-semibold`），禁用大面积亮蓝底。
- **按钮圆角**：控制台实体按钮标准圆角为 **6px (`rounded-md`)**。

---

## 二、MoArk 运营打标规范：营销挂标 vs 系统运行状态灯

| 标签类别 | 视觉语义 | 允许文案 | 使用铁律 |
|---|---|---|---|
| **营销导流挂标** | `promo-*`（橙/红/纯绿字） | `HOT`、`推荐`、`首选`、`免费试用` | 必须绝对贴在卡片右上角（`absolute top-0 right-0`），严禁做成状态圆点 |
| **系统运行状态** | `status-running / pending / processing / error / paused / scaled` | `运行中`、`构建中`、`已停止`、`缩容至零` | 仅表达实例/端点物理生命周期；暗色模式下自动反转实底高对比 |

---

## 三、用新版工具给 MoArk 画页面的两种场景

### 场景 1：命中 MoArk 已有业务切片
```bash
node scripts/mdss-build.js "模型广场" --product moark --dense
```
返回高置信度切片与 3 条 MoArk 专属铁律，配合 `products/moark/rules.md` 与按需 `core/craft/` 诀窍卡组装即可。

### 场景 2：画 MoArk 尚未收录的新页面（自动切通用骨架）
```bash
node scripts/mdss-build.js "AI 对话助手工作台" --product moark --dense
```
工具会诚实切入 `dynamic-skeleton (ai-chat-workbench)`，先按 `core/schemas/blueprint.schema.json` 输出页面小蓝图，再套用 `products/moark/generated/semantic.css` 品牌色完成组装。

### 一键挂载 MoArk 规则到前端项目
```bash
node scripts/init-agent.js --agent modern --product moark --target ../your-moark-app
```
