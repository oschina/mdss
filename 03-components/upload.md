# Upload (文件上传器)

shadcn/ui `upload` 组件。专为大模型微调数据集导入、文档知识库切片投递与企业实名认证资质上传设计，提供虚线拖拽投放区 (Dropzone)、文件大小与格式限制校验、文件列表管理及上传进度条 (Progress) 反馈。

---

## 何时用 / 何时不用

- **用于**：
  - 模型微调任务的数据集文件批量上传（支持 JSONL, CSV, TXT 等格式，大文件断点/进度感知）。
  - RAG 知识库文档投递（PDF, DOCX, Markdown 等文档批量解析）。
  - 企业与个人开发者实名认证材料、营业执照扫描件、资质证书上传。
  - 需要提供虚线拖拽区域，同时展示文件体积、实时上传进度百分比及移除操作的交互流。
- **不要用于**：
  - 单纯更改用户个人头像（改用 `avatar` 配合轻量上传遮罩或单按钮触发）。
  - 仅需在富文本编辑器中粘贴并内嵌插入单张图片（改用编辑器内置上传功能）。

---

## 默认变体

`default`：虚线边框矩形拖拽投放区（`border-2 border-dashed`），居中呈现云上传图标（`UploadCloud` 48px）、主操作文案（“点击或将文件拖拽至此区域上传”）及辅助规格限制说明。下方列表平铺展示已选文件条目与进度条。

---

## 真实视觉规范与 Token 映射

- **拖拽投放区 (Dropzone)**：
  - 边框与背景：`border-2 border-dashed border-border bg-card/40 hover:bg-muted/30 hover:border-primary/50`，圆角 `rounded-lg` (`--radius-card`)。
  - 拖拽悬停中 (`isDragActive`)：边框高亮为 `border-primary`，底色淡蓝 `bg-primary/5`。
  - 中心图标：48px 圆形背景 `bg-primary/10 text-primary`，内嵌 `UploadCloud` 图标。
  - 规格提示文案：字号 `text-xs text-muted-foreground`，居中对齐，严格标注文件格式与体积阈值。
- **文件列表条目 (File Item)**：
  - 容器：浅灰卡片细框 `rounded-md border border-border bg-card p-3`，Hover 变微浅色 `hover:bg-accent/20`。
  - 图标与文件名：左侧 `FileText` 浅灰圆角底座，文件名单行防折行截断 `truncate max-w-[280px]`，伴生等宽文件体积 `text-xs text-muted-foreground font-mono`。
  - 进度条 (`Progress`)：上传中展示 **6px (`h-1.5`)** 主色进度条与百分比数值。
  - 状态图标：成功呈现绿色对勾 (`CheckCircle2 text-emerald-600`)，错误呈现破坏色叹号 (`AlertCircle text-destructive`)。
  - 移除按钮：右侧幽灵图标按钮（`Button variant="ghost" size="icon" h-7 w-7 hover:text-destructive`）。

---

## 状态表现 (States)

| 状态 | 表现 | 规范与 Tailwind |
|---|---|---|
| **default** | 浅灰中性虚线框 + 居中图标与规格提示 | `border-2 border-dashed border-border bg-card/40` |
| **hover** | 边框微蓝、背景微亮 | `hover:border-primary/50 hover:bg-muted/30` |
| **drag-active** | 拖放文件悬停时主色边框高亮与微缩反馈 | `border-primary bg-primary/5 scale-[0.99]` |
| **uploading** | 文件条目内展示动态进度条与加载动效 | `<Progress className="h-1.5" />` + `<Loader2 className="animate-spin text-primary" />` |
| **success** | 绿色对勾状态标记与“已完成”文字 | `text-emerald-600 gap-1` + `<CheckCircle2 />` |
| **error** | 红色叹号与超限/失败告警文案 | `text-destructive` + `<AlertCircle />` |
| **disabled** | 不可交互，透明度降为 50% | `disabled:cursor-not-allowed opacity-50` |

---

## 代码示例 (TSX)

```tsx
import React, { useState } from "react";
import { Upload, type UploadFile } from "@/components/ui/upload";

export function DatasetUploadPanel() {
  const [files, setFiles] = useState<UploadFile[]>([
    {
      id: "f-1",
      name: "financial_qa_train.jsonl",
      size: 142000000,
      status: "success",
      progress: 100,
    },
  ]);

  return (
    <div className="w-full max-w-lg space-y-3">
      <h3 className="text-sm font-semibold text-foreground">上传训练微调数据集</h3>
      <Upload
        files={files}
        onFilesChange={setFiles}
        accept=".jsonl,.csv"
        maxSize={500 * 1024 * 1024}
        title="点击或将数据集拖拽至此上传"
        hint="支持 JSONL, CSV 格式，单文件体积 <= 500MB"
      />
    </div>
  );
}
```

---

## 好例子与坏例子

### 好例子
```tsx
// ✅ 明确注明格式与体积限制，内嵌文件列表与进度条反馈
<Upload
  files={fileList}
  onFilesChange={setFileList}
  accept=".jsonl,.txt"
  maxSize={100 * 1024 * 1024}
  title="上传知识库切片数据"
  hint="支持 JSONL 与 TXT，单个文件不超过 100MB"
/>
```

### 坏例子
```tsx
// ❌ 裸露的原始文件选择框，无任何拖拽、体积限制与上传中进度条反馈
<input type="file" />
// 应改用：具有虚线拖拽区域与进度条的 <Upload> 组件
```
