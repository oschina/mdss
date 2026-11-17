# global-footer

全局统一页脚（Global Footer）是 MoArk 线上公共及门户页面（`moark.com/`, `/models`, `/compute`, `/appstore`, `/datasets`, `/serverless-api`）统一底衬呈现 Block，负责向用户提供系统 5 大业务导航分组、版权归属声明、工信部 ICP 与公安网安双重合规备案、以及双主题与多语言快捷切换能力。

---

## 用途

位于页面最底部，为用户提供：
1. **全域导航入口**：产品、服务、资源与支持、公司、社交媒体 5 大业务列；
2. **法务与合规信息**：展示「Copyright © 2026 moark.com All rights reserved.」、工信部备案（`粤ICP备2025437811号`）与公安备案（`京公网安备 11011502039387 号`）；
3. **语言与地域切换**：支持简体中文 / 英文快捷切换下拉；
4. **沉浸式深浅对齐**：浅色模式下白底浅灰边框，深色模式下深色中性底衬，与页面整体保持视口协调。

---

## 依赖的组件 (Components)

- **[`select`](../03-components/select.md)**：语言切换下拉选择框。
- **[`button`](../03-components/button.md)**：社交媒体与轻量外链按钮。
- **[`separator`](../03-components/separator.md)**：版权与正文之间的横向分隔线。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **外层容器** | 浅色白底，1px 顶部边框 `--border` | `border-t border-border bg-background/95 backdrop-blur-sm mt-auto` | 贯穿全宽底栏 |
| **主体内容宽** | 最大宽 1280px (`max-w-7xl`), 居中 | `container mx-auto px-4 sm:px-6 lg:px-8 py-12` | 规整响应式栅格 |
| **5 栏栅格布局** | 移动端 2 列，桌面端 5 列 | `grid grid-cols-2 md:grid-cols-5 gap-8 mb-12` | 业务分组纵列 |
| **分组标题字号** | 14px (`--text-sm`), 加粗 | `text-sm font-semibold text-foreground tracking-tight` | 产品/服务/资源/公司 |
| **导航链接字号** | 13px~14px (`--text-sm`), 弱化灰 | `text-sm text-muted-foreground hover:text-foreground transition-colors` | 列表单项垂直间距 |
| **底部版权栏** | 顶部 1px 分割线，两端对齐 | `border-t border-border pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground` | 版权与备案号排布 |
| **备案号信息** | 生产真实备案号，可外链工信部 | `text-xs text-muted-foreground hover:text-slate-600 dark:hover:text-slate-300` | 粤ICP备2025437811号 |

---

## 结构解构 (ASCII Diagram)

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ [ 产品 ]          [ 服务 ]          [ 资源与支持 ]      [ 公司 ]          [ 社交媒体 ] │
│  - 可用模型        - 专属推理端点    - 开发者文档        - 关于模力方舟    - 微信公众号 │
│  - 算力市场        - Token精细治理   - 快速接入指南      - 加入我们        - Gitee 社区 │
│  - 应用中心        - 企业私有部署    - 状态监控页        - 服务条款        - 技术交流群 │
│  - 开放数据集      - 模型微调定制    - 意见与建议        - 隐私政策                     │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Copyright © 2026 moark.com All rights reserved.                                        │
│ 粤ICP备2025437811号 · 京公网安备 11011502039387 号                [ 🌐 简体中文 ▼ ]  │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 代码示例 (TSX)

```tsx
import React from "react";
import { Separator } from "@/components/ui/separator";

export function GlobalFooter() {
  const footerSections = [
    {
      title: "产品",
      links: [
        { label: "可用模型", href: "/models" },
        { label: "算力市场", href: "/compute" },
        { label: "应用中心", href: "/appstore" },
        { label: "开放数据集", href: "/datasets" },
        { label: "Serverless API", href: "/serverless-api" },
      ],
    },
    {
      title: "服务",
      links: [
        { label: "专属推理端点", href: "#" },
        { label: "Token 精细治理", href: "#" },
        { label: "企业专属集群", href: "#" },
        { label: "模型微调与蒸馏", href: "#" },
      ],
    },
    {
      title: "资源与支持",
      links: [
        { label: "开发指南", href: "#" },
        { label: "API 参考文档", href: "#" },
        { label: "平台服务状态", href: "#" },
        { label: "反馈与建议", href: "#" },
      ],
    },
    {
      title: "公司",
      links: [
        { label: "关于模力方舟", href: "#" },
        { label: "合作伙伴", href: "#" },
        { label: "服务协议", href: "#" },
        { label: "隐私政策", href: "#" },
      ],
    },
    {
      title: "社交媒体",
      links: [
        { label: "微信公众号", href: "#" },
        { label: "微信技术交流群", href: "#" },
        { label: "Gitee 官方开源", href: "https://gitee.com" },
      ],
    },
  ];

  return (
    <footer className="border-t border-border bg-background text-foreground mt-auto select-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-12">
          {footerSections.map((sec) => (
            <div key={sec.title} className="space-y-3">
              <h4 className="text-sm font-semibold tracking-tight text-foreground">
                {sec.title}
              </h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {sec.links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="hover:text-foreground transition-colors"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>Copyright © 2026 moark.com All rights reserved.</span>
            <a
              href="https://beian.miit.gov.cn"
              target="_blank"
              rel="noreferrer"
              className="hover:underline"
            >
              粤ICP备2025437811号
            </a>
            <span>京公网安备 11011502039387 号</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">🌐 简体中文</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
```
