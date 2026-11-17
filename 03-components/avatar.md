# Avatar

shadcn/ui `avatar` 头像组件。基于 Radix UI Primitive 与 MoArk 语义 Token 构建，用于展示用户个人头像、团队/组织图标或 AI 模型提供商品牌图标（如 Meta, DeepSeek, Qwen 等），并在图片加载失败时优雅降级为文字缩写（Fallback）。

---

## 何时用 / 何时不用

- **用于**：
  - 全局导航栏右侧的用户个人头像。
  - 团队成员管理列表中的用户标识。
  - 模型卡片或端点中的模型品牌图标。
- **不要用于**：
  - 普通的状态指示圆点（改用 8×8px 的状态 Dot）。
  - 大尺寸的插图或营销封面图。

---

## 默认变体

`default`：正圆形（`rounded-full`），带 1px 细微内描边，尺寸支持 24px (`sm`) / 32px (`md`) / 40px (`lg`)。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **常规尺寸 (md)** | **严格 36px ~ 40px** | `h-9 w-9` 或 `h-10 w-10` | 导航栏与卡片标配 |
| **小尺寸 (sm)** | 24px (`h-6 w-6`) | `h-6 w-6 text-xs` | 表格行或紧凑列表内 |
| **圆角** | 绝对圆形 (`rounded-full`) | `rounded-full` | 规整圆形遮罩 |
| **边框** | 1px 实线 `--border` (`--slate-200`) | `border border-border` | 防止白底头像与白底页面融色 |
| **图片裁剪** | 等比裁切填充 | `aspect-square object-cover` | 居中居中 |
| **降级占位 (Fallback)**| 浅灰底 + 居中中性首字母 | `bg-muted text-muted-foreground font-medium` | 图片加载失败或缺失时生效 |

---

## 好例子

```tsx
// 规范的用户与模型头像组合
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export function UserProfileAvatar() {
  return (
    <Avatar className="h-9 w-9 border border-border">
      <AvatarImage src="https://assets.moark.com/avatars/user-92.png" alt="张工" />
      <AvatarFallback className="bg-blue-50 text-blue-600 font-semibold text-xs">
        张
      </AvatarFallback>
    </Avatar>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：没有提供 AvatarFallback，图片 404 时显示破碎图标裂开
<Avatar>
  <AvatarImage src="/broken-link.png" />
</Avatar>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **image-loaded**| 显示真实裁剪图片 |
| **image-error/empty** | 瞬间降级展示占位首字母文本 |
