import * as React from "react";
import { Separator } from "@/components/ui/separator";
import { BrandLogo } from "@/components/ui/brand-logo";
import { cn } from "@/lib/utils";

export interface FooterLinkColumn {
  title: string;
  links: { label: string; href: string }[];
}

export interface GlobalFooterProps {
  className?: string;
  /** 产品语言：默认中文使用 logo-full-cn，英文产品使用 logo-full-en */
  locale?: "zh" | "en";
  /** 自定义品牌 Logo（不传默认 MoArk BrandLogo） */
  logo?: React.ReactNode;
  homeHref?: string;
  homeAriaLabel?: string;
  description?: string;
  columns?: FooterLinkColumn[];
  copyright?: string;
  statusText?: string;
}

const DEFAULT_COLUMNS: FooterLinkColumn[] = [
  {
    title: "产品",
    links: [
      { label: "模型广场", href: "#" },
      { label: "算力容器", href: "#" },
      { label: "Token 治理中心", href: "#" },
      { label: "PocketClaw", href: "#" },
    ],
  },
  {
    title: "开发者",
    links: [
      { label: "API 文档", href: "#" },
      { label: "Python SDK", href: "#" },
      { label: "Node.js SDK", href: "#" },
      { label: "系统状态监控", href: "#" },
    ],
  },
  {
    title: "关于我们",
    links: [
      { label: "关于 MoArk", href: "#" },
      { label: "服务条款", href: "#" },
      { label: "隐私政策", href: "#" },
      { label: "安全合规", href: "#" },
    ],
  },
];

export function GlobalFooter({
  className,
  locale = "zh",
  logo,
  homeHref = "#",
  homeAriaLabel,
  description = "企业级大模型连接与治理基座，提供高性能、安全可控的多模型接入、私有化部署与并发监控服务。",
  columns = DEFAULT_COLUMNS,
  copyright = "© 2026 MoArk Inc. All rights reserved. 京ICP备2024098172号",
  statusText = "所有推理集群运行正常",
}: GlobalFooterProps) {
  return (
    <footer
      className={cn(
        "w-full border-t border-border bg-background text-foreground py-12 px-6 lg:px-8 select-none",
        className
      )}
    >
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8">
          {/* 品牌列 */}
          <div className="col-span-2 space-y-3">
            <a
              href={homeHref}
              aria-label={homeAriaLabel || (locale === "en" ? "MoArk Home" : "模力方舟首页")}
              className="inline-flex items-center shrink-0 hover:opacity-90 transition-opacity"
            >
              {logo ?? <BrandLogo variant={locale === "en" ? "full-en" : "full-cn"} size="sm" />}
            </a>
            <p className="text-xs text-muted-foreground leading-relaxed max-w-sm">
              {description}
            </p>
          </div>

          {/* 链接列 */}
          {columns.map((col) => (
            <div key={col.title} className="space-y-3">
              <h5 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                {col.title}
              </h5>
              <ul className="space-y-2 text-xs text-muted-foreground">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <a href={link.href} className="hover:text-foreground transition-colors">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <Separator />

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <p>{copyright}</p>
          {statusText && (
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5 text-status-success-fg">
                <span className="w-2 h-2 rounded-full bg-status-success-fg animate-pulse" />
                {statusText}
              </span>
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
