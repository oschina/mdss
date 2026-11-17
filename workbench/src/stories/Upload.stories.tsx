import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Upload, type UploadFile } from "@/components/ui/upload";

/**
 * ## MDSS Agent 规范摘要 (Upload)
 *
 * - **核心铁律**：模型微调数据集上传与企业实名认证。采用虚线边框拖拽区 (border-dashed)，居中云上传图标与限制提示，下方展示文件列表与上传进度条。
 * - **视觉风格**：标准卡片半透明底，浅灰虚线，Hover 呈现主色蓝色，支持拖拽悬停高亮。
 * - **反模式**：严禁无任何格式与体积限制提示的盲传输入框；长耗时上传必须提供进度条反馈。
 */
const meta = {
  title: "Components/Upload",
  component: Upload,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/6AExmD4DmJ0I8gHjfvQDri/MoArk",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **拖拽与点击双模**：虚线区域内支持直接拖放文件，亦可点击弹出操作系统文件选择对话框。
2. **多状态进度感知**：文件列表清晰反馈 \`pending\` (等待中), \`uploading\` (带进度条与百分比), \`success\` (绿色勾选), \`error\` (红色警示与错误文案)。
3. **格式与大小拦截**：内置 \`maxSize\` 与 \`accept\` 前置拦截，超过阈值立即给出友好提示。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Upload>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 微调训练数据集上传 (默认生产场景)
export const DatasetUpload: Story = {
  render: () => {
    const [files, setFiles] = React.useState<UploadFile[]>([
      {
        id: "f-1",
        name: "instruction_tuning_qa_v2.jsonl",
        size: 142500000, // 135.9 MB
        status: "success",
        progress: 100,
      },
      {
        id: "f-2",
        name: "domain_knowledge_corpus.jsonl",
        size: 89400000, // 85.2 MB
        status: "uploading",
        progress: 68,
      },
      {
        id: "f-3",
        name: "raw_dialogue_logs.csv",
        size: 580000000, // 553 MB (超限)
        status: "error",
        progress: 0,
        error: "文件超出最大限制 500 MB",
      },
    ]);

    return (
      <div className="w-[560px] p-6 border border-border rounded-xl bg-card space-y-4">
        <div>
          <h4 className="text-sm font-semibold text-foreground">上传训练数据集</h4>
          <p className="text-xs text-muted-foreground">微调任务将读取并切分以下数据集进行 Tokenizer 编码</p>
        </div>
        <Upload
          files={files}
          onFilesChange={setFiles}
          accept=".jsonl,.csv,.txt"
          maxSize={500 * 1024 * 1024}
          title="点击或将数据集文件拖拽至此区域"
          hint="支持 JSONL, CSV, TXT 格式，单个文件不超过 500MB，最多支持 10 个文件"
        />
      </div>
    );
  },
};

// 2. 企业资质与营业执照认证 (图片/PDF)
export const EnterpriseLicenseUpload: Story = {
  render: () => {
    const [files, setFiles] = React.useState<UploadFile[]>([
      {
        id: "lic-1",
        name: "统一社会信用代码营业执照.pdf",
        size: 3200000, // 3.0 MB
        status: "success",
        progress: 100,
      },
    ]);

    return (
      <div className="w-[480px] p-6 border border-border rounded-xl bg-card space-y-4">
        <div>
          <h4 className="text-sm font-semibold text-foreground">企业主体实名资质核验</h4>
          <p className="text-xs text-muted-foreground">请上传加盖公章的最新营业执照彩色扫描件</p>
        </div>
        <Upload
          files={files}
          onFilesChange={setFiles}
          accept=".pdf,.png,.jpg,.jpeg"
          maxSize={20 * 1024 * 1024}
          maxCount={2}
          title="上传营业执照或授权资质凭据"
          hint="支持 PDF, PNG, JPG 格式，单个文件不超过 20MB"
        />
      </div>
    );
  },
};

// 3. 禁用状态
export const Disabled: Story = {
  render: () => (
    <div className="w-[480px]">
      <Upload
        disabled
        title="上传功能已关闭"
        hint="当前实例处于运行中，不支持动态追加训练集"
      />
    </div>
  ),
};
