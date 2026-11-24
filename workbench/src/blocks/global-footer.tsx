import { Separator } from "@/components/ui/separator";
import { BrandLogo } from "@/components/ui/brand-logo";
import { cn } from "@/lib/utils";

export interface GlobalFooterProps {
  className?: string;
  /** 产品语言：默认中文使用 logo-full-cn，英文产品使用 logo-full-en */
  locale?: "zh" | "en";
}

export function GlobalFooter({ className, locale = "zh" }: GlobalFooterProps) {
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
              href="#"
              aria-label={locale === "en" ? "MoArk Home" : "模力方舟首页"}
              className="inline-flex items-center shrink-0 hover:opacity-90 transition-opacity"
            >
              <BrandLogo variant={locale === "en" ? "full-en" : "full-cn"} size="sm" />
            </a>
            <p className="text-xs text-muted-foreground leading-relaxed max-w-sm">
              企业级大模型连接与治理基座，提供高性能、安全可控的多模型接入、私有化部署与并发监控服务。
            </p>
          </div>

          {/* 产品矩阵 */}
          <div className="space-y-3">
            <h5 className="text-xs font-semibold text-foreground uppercase tracking-wider">产品</h5>
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li><a href="#" className="hover:text-foreground transition-colors">模型广场</a></li>
              <li><a href="#" className="hover:text-foreground transition-colors">算力容器</a></li>
              <li><a href="#" className="hover:text-foreground transition-colors">Token 治理中心</a></li>
              <li><a href="#" className="hover:text-foreground transition-colors">PocketClaw</a></li>
            </ul>
          </div>

          {/* 开发者与生态 */}
          <div className="space-y-3">
            <h5 className="text-xs font-semibold text-foreground uppercase tracking-wider">开发者</h5>
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li><a href="#" className="hover:text-foreground transition-colors">API 文档</a></li>
              <li><a href="#" className="hover:text-foreground transition-colors">Python SDK</a></li>
              <li><a href="#" className="hover:text-foreground transition-colors">Node.js SDK</a></li>
              <li><a href="#" className="hover:text-foreground transition-colors">系统状态监控</a></li>
            </ul>
          </div>

          {/* 公司与支持 */}
          <div className="space-y-3">
            <h5 className="text-xs font-semibold text-foreground uppercase tracking-wider">关于我们</h5>
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li><a href="#" className="hover:text-foreground transition-colors">关于 MoArk</a></li>
              <li><a href="#" className="hover:text-foreground transition-colors">服务条款</a></li>
              <li><a href="#" className="hover:text-foreground transition-colors">隐私政策</a></li>
              <li><a href="#" className="hover:text-foreground transition-colors">安全合规</a></li>
            </ul>
          </div>
        </div>

        <Separator />

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <p>© 2026 MoArk Inc. All rights reserved. 京ICP备2024098172号</p>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              所有推理集群运行正常
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
