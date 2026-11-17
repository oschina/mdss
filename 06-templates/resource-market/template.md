# 模板规范：算力与模型资源市场 (resource-market)

> **对应生产原稿**：Figma 官方业务原稿 `可用模型 (314:6223)`  
> **核心定位**：AI 算力与模型检索发现广场，支持多维分类胶囊横向流、卡片流/网格互斥切换、右上角营销贴角挂标与骨架屏容灾。

---

## 1. 结构与区块编排 (Blocks Composition)

```text
NavShell (全局双壳布局: 顶栏 60px 居中 + 侧边栏 40px 锁定项)
  └── PageHeader (标题、应用接入指南操作项、唯一 Primary 接入按钮)
  └── FilterChipGroup (18 维分类胶囊: 高度锁定 28px, 自然平铺无折行)
  └── ToolbarRow (即时搜索框 + 排序下拉 + 视图模式切换: 统一齐平 36px)
  └── Grid (ModelCard 响应式卡片网格)
        ├── Card Header (Logo + 标题 + 快速复制 + 计费价格行)
        ├── Absolute Badge (右上角绝对贴角营销挂标: HOT/推荐/首选)
        └── Card Actions (部署按钮、查看文档)
  └── FloatingActionButtons (右下角客服与工单悬浮微工具)
```

---

## 2. 必须遵守的 3 条核心铁律

1. **[即时搜索栏严禁配置 Primary 按钮]**：ToolbarRow 内搜索框通过回车或防抖实时生效，右侧绝不配置实心 Primary 按钮；
2. **[营销挂标绝对贴角定位]**：HOT、首选、推荐等营销挂标采用 `absolute top-0 right-0 rounded-tr-lg`，严禁塞进行内破坏标题排版；
3. **[空状态只提供次要重置]**：无搜索结果时使用 `EmptyStateCard`，仅提供 `outline` 变体的“重置筛选条件”，绝不使用 Primary 按钮。

---

## 3. CLI 脚手架调用

```bash
# 复制脚手架至宿主项目
node MDSS/scripts/mdss-build.js template resource-market --scaffold src/pages/market

# 输出极简空间骨架 (Prompt 注入模式)
node MDSS/scripts/mdss-build.js template resource-market --skeleton
```
