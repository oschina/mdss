import { useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Copy, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CodeSnippetBoxProps {
  title?: string;
  className?: string;
}

const SNIPPETS = {
  curl: `curl https://api.moark.com/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $MOARK_API_KEY" \\
  -d '{
    "model": "deepseek-r1-distill",
    "messages": [{"role": "user", "content": "Explain quantum computing."}],
    "stream": true
  }'`,
  python: `from openai import OpenAI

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
  nodejs: `import OpenAI from "openai";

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
};

export function CodeSnippetBox({
  title = "实时推理调用接入示例",
  className,
}: CodeSnippetBoxProps) {
  const [activeTab, setActiveTab] = useState<"curl" | "python" | "nodejs">("curl");
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(SNIPPETS[activeTab]);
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
      <Tabs
        value={activeTab}
        onValueChange={(val) => setActiveTab(val as "curl" | "python" | "nodejs")}
      >
        <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-muted/40">
          <span className="text-xs font-semibold text-foreground">{title}</span>

          <div className="flex items-center gap-2">
            <TabsList className="h-7 bg-muted/80">
              <TabsTrigger value="curl" className="text-xs h-6 px-2.5">
                cURL
              </TabsTrigger>
              <TabsTrigger value="python" className="text-xs h-6 px-2.5">
                Python
              </TabsTrigger>
              <TabsTrigger value="nodejs" className="text-xs h-6 px-2.5">
                Node.js
              </TabsTrigger>
            </TabsList>

            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7 text-xs"
              onClick={handleCopy}
              title="复制当前代码片段"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>

        <div className="bg-slate-950 p-4">
          <TabsContent value="curl" className="mt-0">
            <pre className="font-mono text-xs text-slate-200 overflow-x-auto leading-relaxed">
              {SNIPPETS.curl}
            </pre>
          </TabsContent>

          <TabsContent value="python" className="mt-0">
            <pre className="font-mono text-xs text-slate-200 overflow-x-auto leading-relaxed">
              {SNIPPETS.python}
            </pre>
          </TabsContent>

          <TabsContent value="nodejs" className="mt-0">
            <pre className="font-mono text-xs text-slate-200 overflow-x-auto leading-relaxed">
              {SNIPPETS.nodejs}
            </pre>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
