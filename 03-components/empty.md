# Empty

shadcn/ui `empty` 空状态组件。基于 MoArk 语义 Token 构建，用于在列表搜索无结果、初次使用无数据、资源清空或筛选命中为 0 时，为用户提供友好的图文提示与安全的次要引导动作。

---

## 何时用 / 何时不用

- **用于**：
  - 搜索框输入关键词后无匹配项。
  - 分类筛选没有找到对应资源。
  - 用户新开通账号，尚未创建任何 API 密钥或算力容器。
- **不要用于**：
  - 数据正在加载中（改用 [`skeleton`](./skeleton.md) 骨架屏）。
  - 网络错误或系统崩溃（改用 Error 报错容器）。

---

## 默认变体

`default`：居中排布，顶部淡灰色微圆背景图标 + 16px 标题 + 14px 弱化解释文案 + 底部次要（Outline）操作按钮。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **外层容器** | 最小高度 240px ~ 320px，居中对齐 | `min-h-[260px] flex flex-col items-center justify-center p-8 text-center` | 宽松大留白 |
| **插图/图标底框** | 48×48px 浅灰圆底 | `h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4` | 柔和微底衬 |
| **中心图标** | 24×24px 浅灰矢量图标 | `h-6 w-6 text-muted-foreground` | SearchX / Inbox / Folder |
| **标题字号** | 16px (`--text-base`), 半粗 | `text-base font-medium text-foreground` | 明确说明“未找到” |
| **说明文字** | 14px (`--text-sm`), 弱化灰 | `text-sm text-muted-foreground max-w-sm mt-1 mb-4` | 解释原因并提供方案 |
| **引导操作铁律** | **严禁配置 Primary 实心按钮！只提供 Outline/Ghost 次要按钮** | 遵循 `AGENTS.md` | 「空状态只提供次要/重置操作」 |

---

## 好例子

```tsx
// 搜索/筛选无匹配结果的 Empty 规范
import { Button } from "@/components/ui/button";
import { SearchX } from "lucide-react";

export function EmptySearchResults({ onReset }: { onReset: () => void }) {
  return (
    <div className="flex min-h-[300px] flex-col items-center justify-center rounded-lg border border-dashed border-border p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted mb-4">
        <SearchX className="h-6 w-6 text-muted-foreground" />
      </div>
      <h3 className="text-base font-medium text-foreground">未找到匹配的模型</h3>
      <p className="mt-1 mb-4 text-sm text-muted-foreground max-w-sm">
        没有找到符合当前筛选条件的模型，请尝试更改搜索关键字或重置筛选条件。
      </p>
      <Button variant="outline" size="sm" onClick={onReset}>
        清空筛选条件
      </Button>
    </div>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：空状态引导按钮直接使用实心 Primary 按钮，抢占页面主按钮权重并混淆主次逻辑
<Button variant="default">重置搜索</Button>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **default** | 虚线框或纯背景居中陈列 |
