# 11. 存量老项目接入指南（让 AI 复用你现有的组件库）

> **适合谁读**：前端/全栈开发、产品经理 (PM)、UI/UX 设计师。  
> **适用场景**：公司里已经跑了 2 年的老业务系统（比如用 **Vue + Element Plus**、**React + Ant Design**、**Next.js + MUI** 或自研组件库），想让 AI 按 MDSS 的专业 B 端手艺增量写新页面，但**绝对不能破坏老项目原有的组件风格**。

---

## 一、核心原则：老项目里“复用优先，绝不强塞新组件库”

- **新项目 / 从零做原型**：直接用 MDSS 内置的通用积木箱 + `--bundle` 一键打包带走；
- **已有老项目**：先扫描老项目手里有什么现成组件、用了什么 UI 库和 CSS 变量，**让 AI 优先调用你仓库里原有的按钮、表格和弹窗**，同时继续遵守 MDSS 通用底座的 B 端好习惯（单页唯一主按钮、金额等宽右对齐、骨架屏与空状态、拒绝 AI 廉价渐变和 Emoji 图标）。

---

## 二、30 秒给老项目生成“宿主复用档案”

在终端运行存量仓库扫描器：

```bash
# 仅扫描查看报告（不写文件）
node scripts/scan-repo.js --repo ../your-existing-app

# 扫描并在目标老项目根目录一键生成 .design-pack/ 复用档案
node scripts/scan-repo.js --repo ../your-existing-app --emit-pack
```

执行后，会在目标老项目根目录下生成 `.design-pack/` 文件夹，里面有 3 个干净文件：
1. `repo-profile.json`：自动识别出的框架（Vue / React / Next.js）、UI 库（Element Plus / Ant Design / MUI 等）、样式方案与 CSS 变量统计；
2. `host-components.md`：扫描出来的既有业务组件路径清单（明确叮嘱 AI 优先复用它们）；
3. `rules.md`：该老项目专属的增量建页规矩（后续纠错直接往这里记）。

---

## 三、不同岗位在老项目改造中怎么配合？

- **前端开发**：运行一次 `scan-repo.js --emit-pack` + `init-agent.js --agent modern --target ../your-existing-app`，之后让 AI 写新页面前先读 `.design-pack/host-components.md`。
- **UI / UX 设计师**：打开 `.design-pack/repo-profile.json` 检查老项目里提取出的 CSS 变量是否和现行品牌规范一致，把需要统一的新规矩写进 `.design-pack/rules.md`。
- **产品经理 & 运营**：提需求时只需告诉 AI“按这个仓库 `.design-pack/` 里的既有风格，新增一个 XXX 列表页”，无需关心底层是 Vue 还是 React。
