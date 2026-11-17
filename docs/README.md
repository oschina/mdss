# MDSS 官方设计系统文档中心 (Docs Hub)

> **面向岗位**：产品经理 (PM)、UI/UX 设计师、业务运营、前端/全栈工程师及 AI Coding Agent。  
> **核心宗旨**：让小白也能轻松看懂并上手企业级智算云控制台的界面规范，彻底终结跨职能沟通摩擦与 AI 页面“翻车”。

---

## 📚 目录导航 (Table of Contents)

1. [01. 欢迎来到 MDSS (Introduction)](./01-introduction.md)
   * 什么是 MDSS？用盖房子的通俗比喻解读三级范例金字塔；
   * 4 类岗位的极速上手入口。
2. [02. 多角色上手实操秘籍 (Role-Based Playbooks)](./02-playbooks.md)
   * **产品经理篇**：30 秒生成高保真原型的“黄金提示词公式”与实战模板；
   * **设计师篇**：Figma 双知识源规范、三大黄金尺寸与防变形法则；
   * **运营人员篇**：营销导流挂标 vs 系统运行指示灯的严格界限、价格文案规范；
   * **工程师篇**：30 秒接入、单入口 CLI 推荐与组件把玩。
3. [03. 视觉语言与设计基元 (Tokens & Visual System)](./03-tokens.md)
   * 色彩体系：MoArk 品牌蓝、石板灰与状态红绿灯的意图解读；
   * 深浅双主题反转魔法：为什么深色模式状态标签要变实色高对比？
   * 为什么金融金额千万要“等宽靠右”？
   * 空间网格与圆角体系。
4. [04. 28 条不可妥协设计铁律 (The 28 Iron Laws · Dos & Don'ts)](./04-iron-laws.md)
   * 核心三大定律（单页唯一主按钮、金额等宽靠右、侧栏锁定 40px）；
   * 布局与空间规范（60px 顶栏与正圆工具、开放式表格、36px 齐平工具栏）；
   * 交互与反馈规范（骨架屏必配、1.8s 自动复位、右上角绝对贴角营销挂标）；
   * 安全与表单规范（Secret 单次展示与 Checkbox 门禁、时长范围钳制）。
5. [05. 5 大生产级模板画廊 (Template Gallery & Scaffolding)](./05-templates.md)
   * 工作台总览 (`console-overview`)
   * 算力与模型资源市场 (`resource-market`)
   * API 密钥与凭据治理 (`credential-management`)
   * 财务开票与计费中心 (`billing-invoices`)
   * 算力选配与部署向导 (`provisioning-wizard`)
   * 为什么 Astryx 的 `--skeleton` 空间骨架模式是给 AI 的终极杀手锏？
6. [06. 新手常见问题与避坑秘籍 (FAQ & Troubleshooting)](./06-faq.md)
   * 收集产品、设计、运营与开发最高频遇到的 8 个灵魂拷问与解惑。

---

## 💻 本地交互式阅读 (Storybook Docs)

除了阅读 GitHub Markdown 文档外，您还可以通过 Storybook 获取图文并茂的交互式体验（实时调整参数、复制代码、切换深浅双模式）：

```bash
cd workbench
npm run storybook
```
浏览器打开后，直接点击左侧侧边栏的 **`Docs`** 顶级分类即可开始阅读！
