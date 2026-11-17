# nav-shell

导航骨架（Nav Shell）是 MoArk 控制台的全局顶层布局外壳，负责自顶向下组合 **全局顶部导航栏 ([global-nav](./global-nav.md))**、**左侧垂直侧边栏 ([sidebar](./sidebar.md))**、**通栏页面标头 ([page-header](./page-header.md))** 以及 **主内容工作区 (Main Content Area)**。

---

## 用途

作为 MoArk 控制台所有业务页面（如可用模型、个人工作台、Token 资源包、统计日志等）的标准顶层布局容器，统一管控视口滚动边界、双主题换肤、侧边栏吸附与响应式折叠。

---

## 依赖的独立 Blocks

- **[`global-nav`](./global-nav.md)**：顶部 60px 全局导航栏（Logo + 组织上下文切换 + 居中主航道导航 + 正圆形搜索/通知/头像）。
- **[`sidebar`](./sidebar.md)**：左侧 272px 垂直侧边栏（组织标识 + 顶置工作台 + 业务分组带 `+` 微按钮 + 32px 单项 + 克制中性灰激活态 + 防折行排布）。
- **[`page-header`](./page-header.md)**：横向通栏贯穿 Main Area 的页面标头（浅灰底 `bg-slate-50` + 下底细线 + 页面唯一 Primary 按钮）。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / 变量 | Tailwind 对应 | 备注 |
|---|---|---|---|
| **外层视口** | 100vh 满高，禁用外层溢出 | `min-h-screen flex flex-col antialiased` | 整体视口约束 |
| **顶部固定高度** | **严格 60px** | `h-[60px] sticky top-0 z-40` | 承载 `global-nav` |
| **主体容器** | 弹性撑满视口剩余高度 | `flex-1 flex overflow-hidden` | 侧栏与主区横向并排 |
| **侧边栏宽度** | **严格 272px** | `w-[272px] shrink-0` | 承载 `sidebar`，中屏以上显示 |
| **右侧工作区包装** | 弹性垂直列容器 | `flex-1 flex flex-col overflow-hidden` | 包含通栏 Header 与滚动 Main |
| **通栏页面标头** | 横向 100% 撑满，高度 80~96px | `w-full shrink-0 border-b border-border bg-slate-50/90 py-5 sm:py-6` | 承载 `page-header` |
| **主滚动工作区** | 自适应纵向独立滚动 | `flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8` | 业务内容投放区 |
| **工作区内最大宽度** | 1280px (`max-w-7xl`) | `max-w-7xl mx-auto space-y-6` | 防止大屏过度拉伸 |

---

## 骨架结构解构

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│ GlobalNav (h-[60px] 顶部吸顶 / 主导航居中 / 右侧全正圆按钮)                                  │
├──────────────────────┬──────────────────────────────────────────────────────────────────────┤
│ Sidebar (w-[272px])  │ Main Area Wrapper (flex-1 flex flex-col overflow-hidden)             │
│                      │ ┌──────────────────────────────────────────────────────────────────┐ │
│  - 组织工作台        │ │ PageHeader (w-full bg-slate-50 py-6 border-b / 唯一 Primary 按钮)│ │
│  - 资源 (+)          │ └──────────────────────────────────────────────────────────────────┘ │
│    - 可用模型 (灰底) │ ┌──────────────────────────────────────────────────────────────────┐ │
│    - Token 资源包    │ │ Main Content (flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8)          │ │
│  - 治理              │ │   [Filter Chips 筛选胶囊 (多行平铺 flex-wrap, h-7 / 28px)]       │ │
│  - 费用              │ │   [ToolbarRow 统一 36px / h-9 复合行]                            │ │
│  - 账号              │ │   [ModelCards 3列网格 xl:grid-cols-3]                            │ │
│                      │ └──────────────────────────────────────────────────────────────────┘ │
└──────────────────────┴──────────────────────────────────────────────────────────────────────┘
```

---

## 代码示例 (TSX)

```tsx
import React from "react";
import { NavShell } from "@/blocks/nav-shell";
import { PageHeader } from "@/blocks/page-header";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export function ExamplePage() {
  return (
    <NavShell
      activePath="/models"
      // 1. 通栏标头插槽：横向 100% 贯穿右侧视口，浅灰底色与细线贴紧侧栏与视口右边缘
      header={
        <PageHeader
          title="可用模型"
          badgeText="86 款可用"
          description="浏览并接入已支持的高性能大语言模型、视觉及多模态推理端点"
          action={
            <Button variant="default" size="sm">
              <Plus className="mr-1.5 h-4 w-4" />
              申请新模型
            </Button>
          }
        />
      }
      // 2. 底部吸底操作栏插槽 (可选)：仅在右侧视口内部 sticky 吸底，实色防透字，绝不越界覆盖左侧 Sidebar
      footer={
        <div className="w-full max-w-7xl mx-auto py-3 px-6 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">草稿已自动保存</span>
          <Button size="sm">保存更改</Button>
        </div>
      }
    >
      {/* 3. 主内容工作区：居中 max-w-7xl，受 p-6 内边距保护 */}
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* 业务卡片 */}
        </div>
      </div>
    </NavShell>
  );
}
```

---

## 严禁的反模式 (Anti-patterns)

1. **❌ 严禁让 window 全局出现双重滚动条**：
   必须使用 `flex-1 flex overflow-hidden` 锁定外层，仅允许内部 `main` 区域单独纵向滚动。
2. **❌ 严禁将通栏 Page Header 塞入带 padding 的 main 内部**：
   Page Header 是横向 100% 满宽容器，塞入带 padding 的 main 会导致左右产生内凹白边。
