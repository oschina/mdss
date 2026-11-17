# code-snippet-box

代码调用示例块（Code Snippet Box）是 MoArk 开发者文档中心、模型详情页与快速接入指引中的核心 Block，用于提供 cURL、Python、Node.js 等多语言可直接复制的真实请求代码片段。

---

## 用途

位于模型概览、快速入门或接入文档中，为开发者提供：
1. **多语言互斥切换**：cURL / Python OpenAI SDK / JavaScript 一键切换；
2. **沉浸式深色代码框**：无论页面处于深色或浅色主题，代码块内部均保持 `--slate-950` 专业暗黑底色与等宽语法高亮；
3. **一键复制微交互**：点击右上角复制按钮，限时切换为绿色对勾图标，并在 1.5~2 秒内自动复位（严格遵守 `AGENTS.md` 铁律）；
4. **Base URL 与认证标头直观展示**：降低开发者联调门槛。

---

## 依赖的组件 (Components)

- **[`tabs`](../03-components/tabs.md)**：语言分类标签页。
- **[`button`](../03-components/button.md)**：右上角快捷复制按钮。
- **[`scroll-area`](../03-components/scroll-area.md)**：代码水平与垂直滚动区。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **代码框外壳** | 8px 圆角，深色深灰底 `--slate-950` | `rounded-lg bg-slate-950 border border-slate-800 overflow-hidden` | 保持纯黑终端感 |
| **顶部工具条** | 语言 Tabs + 复制按钮，高度 40px | `h-10 px-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between` | 顶部操作行 |
| **代码字体** | **Menlo 等宽字体 (`--font-mono`), 12px** | `font-mono text-xs leading-relaxed text-slate-100 p-4 overflow-x-auto` | 代码标准排版 |
| **复制成功反馈**| **绿色 Check 图标，1.5~2s 自动复位** | 遵循 `AGENTS.md` | 杜绝假常驻状态 |

---

## 结构解构 (ASCII Diagram)

```
┌────────────────────────────────────────────────────────┐
│ [ cURL ] [ Python ] [ Node.js ]          [ 📋 复制代码 ]│ ← 40px 工具栏
├────────────────────────────────────────────────────────┤
│ curl https://api.moark.com/v1/chat/completions \       │ ← 纯黑底色
│   -H "Content-Type: application/json" \                │   Menlo 12px
│   -H "Authorization: Bearer $MOARK_API_KEY" \          │   等宽代码排版
│   -d '{"model": "deepseek-r1", "messages": [...]}'     │
└────────────────────────────────────────────────────────┘
```

---

## 代码示例 (TSX)

```tsx
import React, { useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Copy, Check } from "lucide-react";

export interface CodeSnippetBoxProps {
  snippets: {
    language: string;
    label: string;
    code: string;
  }[];
}

export function CodeSnippetBox({ snippets }: CodeSnippetBoxProps) {
  const [activeLang, setActiveLang] = useState(snippets[0]?.language || "curl");
  const [copied, setCopied] = useState(false);

  const activeSnippet = snippets.find((s) => s.language === activeLang);

  const handleCopy = () => {
    if (!activeSnippet) return;
    navigator.clipboard.writeText(activeSnippet.code);
    setCopied(true);
    // 严格遵循 AGENTS.md：反馈图标 1.5~2 秒内必须限时自动复位
    setTimeout(() => {
      setCopied(false);
    }, 1800);
  };

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950 overflow-hidden text-slate-100 shadow-sm">
      <Tabs value={activeLang} onValueChange={setActiveLang} className="w-full">
        <div className="flex items-center justify-between px-3 h-10 bg-slate-900 border-b border-slate-800">
          <TabsList className="bg-transparent p-0 h-auto gap-1">
            {snippets.map((sn) => (
              <TabsTrigger
                key={sn.language}
                value={sn.language}
                className="h-7 px-2.5 text-xs text-slate-400 data-[state=active]:bg-slate-800 data-[state=active]:text-white rounded"
              >
                {sn.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            className="h-7 px-2 text-xs text-slate-400 hover:text-white hover:bg-slate-800 gap-1.5"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-green-500" />
                <span className="text-green-500">已复制</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>复制代码</span>
              </>
            )}
          </Button>
        </div>

        {snippets.map((sn) => (
          <TabsContent key={sn.language} value={sn.language} className="m-0">
            <pre className="p-4 text-xs font-mono overflow-x-auto leading-relaxed text-slate-200">
              <code>{sn.code}</code>
            </pre>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
```
