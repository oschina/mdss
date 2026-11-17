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
    provider: "MoArk Labs",
    category: "决策模型",
    inputPrice: "0.002",
    outputPrice: "0.004",
    description: "专为复杂决策、逻辑推理与智能体场景深度优化的高性能基座模型。",
    tags: ["决策推理", "智能体", "低延迟"],
    isRecommended: true,
  },
  {
    id: "qwen-2.5-72b-instruct",
    name: "Qwen-2.5-72B-Instruct",
    provider: "Qwen Team",
    category: "文本生成",
    inputPrice: "0.012",
    outputPrice: "0.024",
    description: "阿里开源旗舰全尺寸模型，在数学、编程及指令遵循上表现卓越。",
    tags: ["代码生成", "长文本", "高精度"],
    isRecommended: true,
  },
  {
    id: "deepseek-v3",
    name: "DeepSeek-V3",
    provider: "DeepSeek",
    category: "代码与推理",
    inputPrice: "0.004",
    outputPrice: "0.008",
    description: "业界领先的 MoE 架构推理与代码生成模型，极高性价比与高吞吐并发。",
    tags: ["MoE", "代码专家", "开源王者"],
  },
  {
    id: "sd-3.5-large",
    name: "Stable Diffusion 3.5 Large",
    provider: "Stability AI",
    category: "图像生成",
    inputPrice: "0.040",
    outputPrice: "0.040",
    description: "高度写实与超清细节的多模态图像生成底模，支持复杂排版与文字渲染。",
    tags: ["图像生成", "文生图", "超清画质"],
  },
  {
    id: "whisper-large-v3",
    name: "Whisper-Large-v3-Turbo",
    provider: "OpenAI",
    category: "语音识别",
    inputPrice: "0.006",
    outputPrice: "0.006",
    description: "多语种高精度语音转录与即时自动翻译端点，抗噪与术语识别表现极佳。",
    tags: ["ASR", "多语种", "极速转录"],
    isFree: true,
  },
  {
    id: "bge-m3-multilingual",
    name: "BGE-M3-Multilingual",
    provider: "BAAI",
    category: "文本向量",
    inputPrice: "0.001",
    outputPrice: "0.001",
    description: "支持密集检索、稀疏检索与多向量混合重排的通用文本嵌入模型。",
    tags: ["Embedding", "RAG", "混合检索"],
  },
];

export function ResourceMarket() {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchValue, setSearchValue] = useState("");
  const [sortValue, setSortValue] = useState("popular");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");

  const filteredModels = MOCK_MODELS.filter((model) => {
    const matchesCategory =
      selectedCategory === "all" ||
      model.tags.some((tag) => tag.includes(selectedCategory));
    const matchesSearch =
      model.name.toLowerCase().includes(searchValue.toLowerCase()) ||
      model.description.toLowerCase().includes(searchValue.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <NavShell
      activePath="/models"
      header={
        <PageHeader
          title="可用模型"
          badgeText="86 款可用"
          description="浏览并接入已支持的高性能大语言模型、视觉及多模态推理端点"
          icon={<Layers className="h-5 w-5" />}
          actions={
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
      <div className="space-y-6 pb-12">
        {/* 2. 分类筛选胶囊行 */}
        <section aria-label="模型分类过滤">
          <FilterChipGroup
            items={CATEGORIES}
            selectedId={selectedCategory}
            onSelect={setSelectedCategory}
          />
        </section>

        {/* 3. 工具栏 */}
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

        {/* 4. 模型卡片网格 */}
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
                  onDeploy={(m) => console.log("部署模型:", m.id)}
                />
              ))}
            </div>
          ) : (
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

      <FloatingActionButtons
        onFeedbackClick={() => alert("打开反馈建议")}
      />
    </NavShell>
  );
}

export default ResourceMarket;
