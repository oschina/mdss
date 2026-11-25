import { useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Copy, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CodeSnippetTab {
  key: string;
  label: string;
  code: string;
}

export interface CodeSnippetBoxProps {
  title?: string;
  /** 可选自定义多语言代码片段（不传则默认使用内置示例） */
  tabs?: CodeSnippetTab[];
  className?: string;
}

const DEFAULT_TABS: CodeSnippetTab[] = [
  {
    key: "curl",
    label: "cURL",
    code: `curl https://api.moark.com/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $MOARK_API_KEY" \\
  -d '{
    "model": "deepseek-r1-distill",
    "messages": [{"role": "user", "content": "Explain quantum computing."}],
    "stream": true
  }'`,
  },
  {
    key: "python",
    label: "Python",
    code: `from openai import OpenAI

client = OpenAI(
    base_url="https://api.moark.com/v1",
    api_key="your-moark-api-key"
)

response = client.chat.completions.create(
    model="deepseek-r1-distill",
    messages=[{"role": "user", "content": "Explain quantum computing."}],
    stream=True
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")`,
  },
  {
    key: "nodejs",
    label: "Node.js",
    code: `import OpenAI from "openai";

const openai = new OpenAI({
  baseURL: "https://api.moark.com/v1",
  apiKey: process.env.MOARK_API_KEY,
});

const stream = await openai.chat.completions.create({
  model: "deepseek-r1-distill",
  messages: [{ role: "user", content: "Explain quantum computing." }],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content || "");
}`,
  },
];

export function CodeSnippetBox({
  title = "实时推理调用接入示例",
  tabs = DEFAULT_TABS,
  className,
}: CodeSnippetBoxProps) {
  const effectiveTabs = tabs.length > 0 ? tabs : DEFAULT_TABS;
  const [activeTab, setActiveTab] = useState<string>(effectiveTabs[0].key);
  const [copied, setCopied] = useState(false);

  const currentSnippet = effectiveTabs.find((t) => t.key === activeTab) ?? effectiveTabs[0];

  const handleCopy = () => {
    navigator.clipboard?.writeText(currentSnippet.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-card overflow-hidden shadow-sm select-none",
        className
      )}
    >
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-muted/40">
          <span className="text-xs font-semibold text-foreground">{title}</span>

          <div className="flex items-center gap-2">
            <TabsList className="h-7 bg-muted/80">
              {effectiveTabs.map((tab) => (
                <TabsTrigger key={tab.key} value={tab.key} className="text-xs h-6 px-2.5">
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>

            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7 text-xs"
              onClick={handleCopy}
              title="复制当前代码片段"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-status-success-fg" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </Button>
          </div>
        </div>

        <div className="bg-surface-code p-4">
          {effectiveTabs.map((tab) => (
            <TabsContent key={tab.key} value={tab.key} className="mt-0">
              <pre className="font-mono text-xs text-surface-code-foreground/90 overflow-x-auto leading-relaxed">
                {tab.code}
              </pre>
            </TabsContent>
          ))}
        </div>
      </Tabs>
    </div>
  );
}
