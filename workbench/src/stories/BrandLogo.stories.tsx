import type { Meta, StoryObj } from "@storybook/react";
import { BrandLogo } from "@/components/ui/brand-logo";

/**
 * ## MDSS Agent 规范摘要 (Brand Logo)
 *
 * - **唯一真相源**：Figma `MoArk-Design-System` Node `18544:804` (`logo standard`)。
 * - **语言变体规则**：中文产品默认使用 `full-cn`（图形 + 模力方舟），英文/国际化产品使用 `full-en`（图形 + MoArk），紧凑/折叠场景使用 `icon`。
 * - **绝对禁止**：严禁用蓝底字母方块（`M`）或纯文本拼装假 Logo，严禁非等比拉伸与私改品牌颜色。
 */
const meta = {
  title: "Components/BrandLogo",
  component: BrandLogo,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System?node-id=18544-804",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **默认中文、英文切 En**：中文控制台与门户默认 \`variant="full-cn"\`，英文产品使用 \`variant="full-en"\`。
2. **双主题自适应**：默认 \`theme="auto"\` 自动在浅色背景渲染黑色、\`.dark\` 深色背景渲染纯白色。
3. **锁定纵横比**：仅通过 \`size\`（\`sm\` / \`md\` / \`lg\`）或 \`h-*\` 控制高度，必须保持 \`w-auto shrink-0\`。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof BrandLogo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DefaultChinese: Story = {
  args: {
    variant: "full-cn",
    theme: "auto",
    size: "md",
  },
};

export const AllOfficialVariants: Story = {
  render: () => (
    <div className="space-y-6 w-[560px]">
      <div className="p-6 rounded-lg border border-border bg-white space-y-5">
        <div className="text-xs font-medium text-slate-500">浅色背景（Light Theme）</div>
        <div className="flex flex-wrap items-center gap-8">
          <div className="space-y-2">
            <BrandLogo variant="icon" theme="light" size="lg" />
            <div className="text-[11px] font-mono text-slate-500">logo-icon</div>
          </div>
          <div className="space-y-2">
            <BrandLogo variant="full-cn" theme="light" size="lg" />
            <div className="text-[11px] font-mono text-slate-500">logo-full-cn (中文默认)</div>
          </div>
          <div className="space-y-2">
            <BrandLogo variant="full-en" theme="light" size="lg" />
            <div className="text-[11px] font-mono text-slate-500">logo-full-en (英文产品)</div>
          </div>
        </div>
      </div>

      <div className="p-6 rounded-lg border border-slate-800 bg-slate-950 space-y-5">
        <div className="text-xs font-medium text-slate-400">深色背景（Dark Theme）</div>
        <div className="flex flex-wrap items-center gap-8">
          <div className="space-y-2">
            <BrandLogo variant="icon" theme="dark" size="lg" />
            <div className="text-[11px] font-mono text-slate-400">logo-icon (white)</div>
          </div>
          <div className="space-y-2">
            <BrandLogo variant="full-cn" theme="dark" size="lg" />
            <div className="text-[11px] font-mono text-slate-400">logo-full-cn-white</div>
          </div>
          <div className="space-y-2">
            <BrandLogo variant="full-en" theme="dark" size="lg" />
            <div className="text-[11px] font-mono text-slate-400">logo-full-en-white</div>
          </div>
        </div>
      </div>
    </div>
  ),
};

export const SizeScale: Story = {
  render: () => (
    <div className="flex flex-col gap-5 items-start">
      <div className="flex items-center gap-4">
        <span className="w-16 text-xs font-mono text-muted-foreground">sm (24px)</span>
        <BrandLogo variant="full-cn" size="sm" />
      </div>
      <div className="flex items-center gap-4">
        <span className="w-16 text-xs font-mono text-muted-foreground">md (28px)</span>
        <BrandLogo variant="full-cn" size="md" />
      </div>
      <div className="flex items-center gap-4">
        <span className="w-16 text-xs font-mono text-muted-foreground">lg (36px)</span>
        <BrandLogo variant="full-cn" size="lg" />
      </div>
    </div>
  ),
};
