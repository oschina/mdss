# Accordion

shadcn/ui `accordion` 手风琴折叠面板组件。基于 Radix UI Primitive 与 MoArk 语义 Token 构建，用于纵向堆叠并按需展开/收起大段内容（如常见问题 FAQ、模型参数高级选项）。

---

## 何时用 / 何时不用

- **用于**：
  - FAQ 常见问题解答页面。
  - 表单中的「高级配置」（默认折叠，避免过多字段压迫常规用户）。
  - 长条目列表的展开查看技术规格。
- **不要用于**：
  - 必须让用户一眼完整阅读的核心关键警示（改用 [`alert`](./alert.md)）。
  - 选项之间的互斥导航切换（改用 [`tabs`](./tabs.md)）。

---

## 默认变体

`single`（一次只允许展开一个面板，也可配置为 `multiple`），带右侧旋转指示小箭头（ChevronDown）。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **下边框** | 1px `--border` 实线 | `border-b border-border` | 项与项之间横线分割 |
| **触发条高度** | 44px ~ 48px (`py-4`) | `py-4 font-medium transition-all` | 易于点击的触控区域 |
| **文字字号** | 14px / 16px (`--text-sm` / `--text-base`) | `text-sm sm:text-base` | 标题清晰 |
| **展开箭头动效** | 旋转 180 度 | `[&[data-state=open]>svg]:rotate-180 duration-200` | 平滑旋转反馈 |
| **展开内容动画** | 纵向平滑展开收起 | `data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down` | 避免高度突跳 |

---

## 好例子

```tsx
// FAQ 折叠问答
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export function FAQSection() {
  return (
    <Accordion type="single" collapsible className="w-full">
      <AccordionItem value="item-1">
        <AccordionTrigger>Token 是如何计费的？</AccordionTrigger>
        <AccordionContent className="text-muted-foreground text-sm">
          根据用户调用模型时实际消耗的 Prompt 输入 Token 与 Completion 输出 Token 综合计算，按百万 Token (M) 阶梯精准扣费。
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="item-2">
        <AccordionTrigger>如何申请独占 GPU 算力容器？</AccordionTrigger>
        <AccordionContent className="text-muted-foreground text-sm">
          进入「算力市场」，选择所需的卡型（如 Ascend 910B 或 RTX 4090），点击一键部署即可在 60 秒内拉起独立容器环境。
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：在 AccordionTrigger 里放入额外的按钮或复选框，导致触发点击事件冒泡冲突
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **closed** | 内容收起隐藏，右侧箭头朝下 |
| **open** | 内容平滑滑出展开，右侧箭头翻转 180 度朝上 |
| **hover** | 触发标题带有下划线或颜色微调反馈 |
