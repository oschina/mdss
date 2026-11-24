import type { Meta, StoryObj } from "@storybook/react";
import {
  Search,
  Bell,
  Copy,
  Check,
  Plus,
  Trash2,
  Settings,
  ChevronDown,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";
import { MOARK_ICON_REGISTRY } from "@/components/ui/moark-icons";

function IconShowcase() {
  return (
    <div className="max-w-5xl space-y-10 p-4">
      <section className="space-y-4">
        <div>
          <h3 className="text-base font-semibold text-foreground">
            1. MoArk 专属业务图标（{MOARK_ICON_REGISTRY.length} 个 · Figma Node 4:463）
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            来源：<code>@/components/ui/moark-icons</code>，原始 SVG 归档于 <code>assets/icons/</code>。用于核心产品线、算力、微调、账单等业务域标识。
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
          {MOARK_ICON_REGISTRY.map((item) => {
            const IconComp = item.component;
            return (
              <div
                key={item.slug}
                className="flex flex-col items-center justify-center gap-2 p-3 rounded-lg border border-border bg-card hover:bg-muted/40 transition-colors text-center"
              >
                <IconComp className="h-5 w-5 shrink-0 text-foreground" />
                <div className="text-xs font-medium text-foreground truncate w-full" title={item.name}>
                  {item.slug}
                </div>
                <div className="text-[10px] font-mono text-muted-foreground truncate w-full" title={item.figmaName}>
                  {item.figmaName}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h3 className="text-base font-semibold text-foreground">
            2. 通用线性 UI 图标（lucide-react · 对应 Figma icon/* 884 项）
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            默认 <code>h-4 w-4 shrink-0</code>（16px），严禁手写裸 <code>&lt;svg&gt;</code> 或混用其他图标库。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 p-4 rounded-lg border border-border bg-card">
          {[
            { name: "Search", Icon: Search },
            { name: "Bell", Icon: Bell },
            { name: "Copy", Icon: Copy },
            { name: "Check", Icon: Check },
            { name: "Plus", Icon: Plus },
            { name: "Trash2", Icon: Trash2 },
            { name: "Settings", Icon: Settings },
            { name: "ChevronDown", Icon: ChevronDown },
            { name: "ExternalLink", Icon: ExternalLink },
            { name: "AlertTriangle", Icon: AlertTriangle },
          ].map(({ name, Icon }) => (
            <div key={name} className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-muted/50 text-xs">
              <Icon className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
              <span className="font-mono text-foreground">{name}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

const meta = {
  title: "Components/Icons",
  component: IconShowcase,
  parameters: {
    layout: "padded",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System?node-id=4-463",
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof IconShowcase>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Gallery: Story = {};
