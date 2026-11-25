import { useState } from "react";
import { Layers, AlertCircle, Plus } from "lucide-react";
import { NavShell } from "@/blocks/nav-shell";
import { PageHeader } from "@/blocks/page-header";
import { FilterChipGroup, FilterChipItem } from "@/blocks/filter-chip-group";
import { ToolbarRow, ViewMode } from "@/blocks/toolbar-row";
import { ModelCard, ModelCardData } from "@/blocks/model-card";
import { FloatingActionButtons } from "@/blocks/floating-action-buttons";
import { Button } from "@/components/ui/button";

const CATEGORIES: FilterChipItem[] = [
  { id: "all", label: "全部", count: 86 },
  { id: "decision", label: "决策模型", count: 8 },
  { id: "text", label: "文本生成", count: 32 },
  { id: "code", label: "AI 编程模型", count: 12 },
  { id: "openclaw", label: "OpenClaw 模型", count: 6 },
  { id: "vision", label: "视觉模型", count: 14 },
  { id: "multimodal", label: "语音多模态", count: 8 },
  { id: "image", label: "图像生成与处理", count: 14 },
  { id: "science", label: "AI for Science", count: 6 },
  { id: "3d", label: "3D生成", count: 4 },
  { id: "ocr", label: "文档处理OCR", count: 9 },
  { id: "video", label: "视频生成", count: 7 },
  { id: "asr", label: "自动语音识别", count: 5 },
  { id: "tts", label: "语音和音频合成", count: 8 },
  { id: "embedding", label: "向量化和重排", count: 11 },
  { id: "risk", label: "风控识别", count: 3 },
  { id: "industry", label: "行业大模型", count: 10 },
  { id: "global", label: "海外模型", count: 15 },
];

const MOCK_MODELS: ModelCardData[] = [
  {
    id: "neohorse-jev-4b",
    name: "NeoHorse-Jev-4B",
    provider: "TokenRhythm",
    logoSvg: (
      <svg viewBox="0 0 32 32" className="w-full h-full fill-none" xmlns="http://www.w3.org/2000/svg">
        <path d="M7 6H21L25 10V18L19 24V28H15V22L21 16V11H9V28H5V8L7 6Z" fill="#2563eb" />
      </svg>
    ),
    inputPrice: "¥ 0.1 /M",
    outputPrice: "¥ 0 /M",
    description: "NeoHorse-Jev-4B 是 TokenRhythm 发布的 4B 级结构化决策模型，基于 NeoHorse-1-4B 构建，面向 Agent 工作流中的路由、条件判断、工具选择与结构化 JSON 输出做了深度强化学习优化。",
    tags: ["32K", "多模态"],
    isRecommended: true,
  },
  {
    id: "deepseek-v3",
    name: "DeepSeek-V3",
    provider: "DeepSeek",
    logoSvg: (
      <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <circle cx="50" cy="50" r="48" fill="#0066FF"/>
        <path d="M25 58 C32 45, 52 42, 75 52 C70 65, 48 70, 32 64 C28 62, 26 60, 25 58 Z" fill="#FFFFFF"/>
        <circle cx="68" cy="52" r="3" fill="#0066FF"/>
      </svg>
    ),
    inputPrice: "¥ 2.0 /M",
    outputPrice: "¥ 8.0 /M",
    description: "671B 参数 MoE 模型，具备极致的性价比与强大的中英文通用推理与代码生成能力。",
    tags: ["开源", "64K", "MoE架构", "高吞吐"],
    isRecommended: true,
  },
  {
    id: "qwen-2.5-72b-instruct",
    name: "Qwen2.5-72B-Instruct",
    provider: "Alibaba",
    logoSvg: (
      <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <polygon points="50,15 80,32 80,68 50,85 20,68 20,32" fill="#615CED"/>
        <polygon points="50,15 80,32 50,50 20,32" fill="#7C77F4"/>
        <polygon points="50,50 80,68 50,85 20,68" fill="#4B45D6"/>
      </svg>
    ),
    inputPrice: "¥ 8.0 /M",
    outputPrice: "¥ 24.0 /M",
    description: "通义千问最新旗舰开源模型，在复杂推理、数学解题与多语言指令遵循上表现顶尖。",
    tags: ["开源", "128K", "Function Calling", "长文本"],
  },
  {
    id: "glm-4-plus",
    name: "GLM-4-Plus",
    provider: "Zhipu AI",
    logoSvg: (
      <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <circle cx="50" cy="50" r="46" fill="#3B82F6"/>
        <path d="M50 22 L58 42 L78 50 L58 58 L50 78 L42 58 L22 50 L42 42 Z" fill="#FFFFFF"/>
      </svg>
    ),
    inputPrice: "¥ 10.0 /M",
    outputPrice: "¥ 30.0 /M",
    description: "智谱最新高智能旗舰模型，支持长文本理解、高级数据分析与复杂工具调用。",
    tags: ["128K", "全功能", "企业级"],
    isRecommended: true,
  },
  {
    id: "internlm2.5-20b-chat",
    name: "InternLM2.5-20B-Chat",
    provider: "Shanghai AI Lab",
    logoSvg: (
      <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" rx="20" fill="#0EA5E9"/>
        <path d="M30 35 H70 V65 H30 Z" fill="none" stroke="#FFFFFF" strokeWidth="8"/>
        <circle cx="50" cy="50" r="10" fill="#FFFFFF"/>
      </svg>
    ),
    inputPrice: "免费",
    outputPrice: "免费",
    description: "面向推理与数学优化的轻量级开源大模型，支持 1M 超长上下文，极低成本部署。",
    tags: ["开源", "1M上下文", "极低延迟"],
    isFree: true,
  },
];

export function AvailableModelsPage() {
  const [currentNav, setCurrentNav] = useState("/models");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchValue, setSearchValue] = useState("");
  const [sortValue, setSortValue] = useState("latest");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");

  // 数据过滤逻辑
  const filteredModels = MOCK_MODELS.filter((model) => {
    const matchesCategory =
      selectedCategory === "all" || model.tags.includes(selectedCategory) || model.id.includes(selectedCategory);
    const matchesSearch =
      model.name.toLowerCase().includes(searchValue.toLowerCase()) ||
      model.description.toLowerCase().includes(searchValue.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <NavShell
      activePath={currentNav}
      sidebarProps={{ onNavigate: setCurrentNav }}
      headerNode={
        /* 1. 通栏页面标头 (100% 满宽，浅灰背景 + 底边细线) */
        <PageHeader
          title="可用模型"
          badgeText="86 款可用"
          description="浏览并接入已支持的高性能大语言模型、视觉及多模态推理端点"
          icon={<Layers className="h-5 w-5" />}
          action={
            <Button
              variant="default"
              size="sm"
              onClick={() => alert("打开申请新模型接入对话框")}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              申请新模型接入
            </Button>
          }
        />
      }
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {/* 2. 分类筛选胶囊行 (Filter Chip Group) - 多行平铺 flex-wrap，高度 28px */}
        <section aria-label="模型分类过滤">
          <FilterChipGroup
            items={CATEGORIES}
            selectedId={selectedCategory}
            onSelect={setSelectedCategory}
          />
        </section>

        {/* 3. 工具栏 (Toolbar Row) - 高度统一锁定 36px / h-9 */}
        <section aria-label="模型检索与工具">
          <ToolbarRow
            searchValue={searchValue}
            onSearchChange={setSearchValue}
            sortValue={sortValue}
            onSortChange={setSortValue}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
          />
        </section>

        {/* 4. 模型卡片网格 - 桌面端标准 3 列 (xl:grid-cols-3) */}
        <section aria-label="模型列表呈现">
          {filteredModels.length > 0 ? (
            <div
              className={
                viewMode === "grid"
                  ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
                  : "flex flex-col gap-3"
              }
            >
              {filteredModels.map((model) => (
                <ModelCard
                  key={model.id}
                  model={model}
                  onDeploy={(selected) => console.log("选中模型:", selected.id)}
                />
              ))}
            </div>
          ) : (
            /* Empty 状态 */
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center border border-dashed border-border rounded-lg bg-card/50">
              <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground mb-3">
                <AlertCircle className="h-6 w-6" />
              </div>
              <h3 className="text-base font-medium">未找到匹配的模型</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                当前筛选条件或搜索关键词 “{searchValue}” 没有对应结果，请尝试清除关键词或切换其他分类。
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setSearchValue("");
                  setSelectedCategory("all");
                }}
              >
                重置筛选条件
              </Button>
            </div>
          )}
        </section>
      </div>

      {/* 悬浮辅助操作组 */}
      <FloatingActionButtons
        onFeedbackClick={() => alert("打开反馈建议")}
      />
    </NavShell>
  );
}
