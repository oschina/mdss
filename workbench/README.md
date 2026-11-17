# MDSS Workbench (人类浏览与核验展台)

本项目是 MDSS 面向人类团队（设计师、前端工程师、产品经理）的组件沙箱与核验工作台。

## 特点
- **零污染解耦**：不影响外层 MDSS 面向 Agent 的纯文本规范库。
- **单一真理来源**：直接引用外层 `01-primitives/primitives.css` 与 `02-semantic/semantic.css`。
- **三库打通**：
  - 嵌入 Figma 原稿（借助 `@storybook/addon-designs`）；
  - 动态渲染真实 React + Tailwind (shadcn/ui) 组件；
  - 同屏呈现写给 Agent 的排他规则与好坏例子。

## 本地启动

```bash
cd MDSS/workbench
npm run storybook
```

启动后在本地 `http://localhost:6006` 查看。

## 静态构建

```bash
cd MDSS/workbench
npm run build-storybook
```
输出位于 `storybook-static/` 目录。
