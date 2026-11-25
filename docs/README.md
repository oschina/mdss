# MDSS 官方设计系统文档中心 (Docs Hub)

> **面向岗位**：产品经理 (PM)、UI/UX 设计师、业务运营、前端/全栈工程师及 AI Coding Agent。  
> **核心宗旨**：用大白话讲清企业级 B 端界面的设计规范与使用流程，让不同岗位拿来就能用，彻底终结跨职能沟通摩擦与 AI 页面“翻车”。  
> **当前版本基线（阶段 1 已完成）**：已正式拆分「通用底座 (`core/`) + 产品档案包 (`products/moark/`)」，上线四层配色唯一源头编译器、`--product` 多产品切换、无关需求动态骨架诚实兜底，以及现代 AI 规则挂载（`AGENTS.md` / `.cursor/rules/mdss.mdc` / `SKILL.md`）。

---

## 📚 目录导航 (Table of Contents)

1. [01. 欢迎来到 MDSS (Introduction)](./01-introduction.md)
   * 什么是 MDSS？用“通用手艺 + 产品档案”和“搭积木建房子”的通俗比喻讲清核心理念；
   * 4 类岗位（PM / 设计师 / 运营 / 开发）的极速上手入口与多产品演进路线。
2. [02. 多角色上手实操秘籍 (Role-Based Playbooks)](./02-playbooks.md)
   * **产品经理篇**：30 秒生成高保真原型的分级提示词模板与新产品资料清单；
   * **设计师篇**：Figma 双知识源、三大黄金尺寸、以及通用语义配色（一键换肤）规范；
   * **运营人员篇**：营销导流挂标 vs 系统运行指示灯的严格界限、价格与金额书写规范；
   * **工程师篇**：30 秒接入、可配置通用壳层与主从表格用法、本地一键编译与规范体检命令。
3. [03. 视觉语言与设计基元 (Tokens & Visual System)](./03-tokens.md)
   * 色彩体系：品牌主色、中性表面与通用状态色（`success / warning / info / danger / neutral`）的意图解读；
   * 深浅双主题反转魔法：为什么深色模式状态标签要变实色高对比？
   * 为什么金融金额千万要“等宽靠右”？
   * 空间网格、字体变量与圆角体系。
4. [04. 28 条不可妥协设计铁律 (The 28 Iron Laws · Dos & Don'ts)](./04-iron-laws.md)
   * 核心三大定律（单页唯一主按钮、金额等宽靠右、侧栏锁定 40px）；
   * 布局与空间规范（60px 顶栏与正圆工具、开放式表格、36px 齐平工具栏、窄屏抽屉自适应）；
   * 交互与反馈规范（骨架屏必配、1.8s 自动复位、右上角绝对贴角营销挂标）；
   * 安全与表单规范（Secret 单次展示与 Checkbox 门禁、时长范围钳制）。
5. [05. 5 大生产级模板画廊 (Template Gallery & Scaffolding)](./05-templates.md)
   * 工作台总览 (`console-overview`)
   * 算力与模型资源市场 (`resource-market`)
   * API 密钥与凭据治理 (`credential-management`)
   * 财务开票与计费中心 (`billing-invoices`)
   * 算力选配与部署向导 (`provisioning-wizard`)
   * 为什么 `--skeleton` 空间骨架模式是给 AI 的终极杀手锏？
6. [06. 常见问题与避坑秘籍 (FAQ & Troubleshooting)](./06-faq.md)
   * 收集产品、设计、运营与开发最高频遇到的 10 个灵魂拷问与排错指南（含多产品协同与一键质检）。
7. [07. 一张图看懂「通用底座 + 产品档案包」（阶段 1 通俗指南）](./07-core-and-product-packs.md)
   * 用大白话讲清通用底座（`core/`）、产品档案包（`products/<产品名>/`）和四层配色唯一源头编译器；
   * 附产品经理、设计师、运营、开发 4 类岗位的对号入座用法。
8. [08. 用新版给 MoArk 画页面（含“没现成模板怎么办”）](./08-use-for-moark-v2.md)
   * 实操演示 `--product moark` 推荐、无关需求诚实切换「通用动态骨架」、四角色协同 4 步法与现代 AI 规则一键挂载。

---

## 💻 本地交互式阅读 (Storybook Docs)

除了阅读 GitHub Markdown 文档外，您还可以通过 Storybook 获取图文并茂的交互式体验（实时调整参数、复制代码、切换深浅双模式）：

```bash
cd workbench
npm run storybook
```
浏览器打开后，直接点击左侧侧边栏的 **`Docs`** 顶级分类即可开始阅读！
