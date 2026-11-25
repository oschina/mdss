import * as React from "react";
import { UploadCloud, FileText, CheckCircle2, AlertCircle, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";

export type UploadFileStatus = "pending" | "uploading" | "success" | "error";

export interface UploadFile {
  id: string;
  name: string;
  size: number;
  type?: string;
  status?: UploadFileStatus;
  progress?: number; // 0 - 100
  error?: string;
  url?: string;
  rawFile?: File;
}

export interface UploadProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "defaultValue"> {
  files?: UploadFile[];
  defaultValue?: UploadFile[];
  onFilesChange?: (files: UploadFile[]) => void;
  onUpload?: (file: File) => Promise<void> | void;
  accept?: string;
  maxSize?: number; // 单文件大小限制 (bytes)
  maxCount?: number;
  multiple?: boolean;
  disabled?: boolean;
  title?: string;
  hint?: string;
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

const Upload = React.forwardRef<HTMLDivElement, UploadProps>(
  (
    {
      files: controlledFiles,
      defaultValue = [],
      onFilesChange,
      onUpload,
      accept,
      maxSize,
      maxCount,
      multiple = true,
      disabled = false,
      title = "点击或将文件拖拽至此区域上传",
      hint = "支持 JSONL, CSV, TXT 格式，单个文件不超过 500MB",
      className,
      ...props
    },
    ref
  ) => {
    const [internalFiles, setInternalFiles] = React.useState<UploadFile[]>(defaultValue);
    const [isDragActive, setIsDragActive] = React.useState(false);
    const inputRef = React.useRef<HTMLInputElement | null>(null);

    const isControlled = controlledFiles !== undefined;
    const fileList = isControlled ? controlledFiles : internalFiles;

    const updateFiles = React.useCallback(
      (newFiles: UploadFile[]) => {
        if (!isControlled) {
          setInternalFiles(newFiles);
        }
        onFilesChange?.(newFiles);
      },
      [isControlled, onFilesChange]
    );

    const processAddedFiles = React.useCallback(
      (incomingFiles: File[]) => {
        if (disabled) return;

        let availableSlots = Infinity;
        if (maxCount) {
          availableSlots = Math.max(0, maxCount - fileList.length);
          if (availableSlots <= 0) return;
        }

        const validFilesToAdd: UploadFile[] = [];

        for (let i = 0; i < Math.min(incomingFiles.length, availableSlots); i++) {
          const file = incomingFiles[i];
          const fileId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

          // 尺寸超出检查
          let isOverSize = false;
          if (maxSize && file.size > maxSize) {
            isOverSize = true;
          }

          const uploadItem: UploadFile = {
            id: fileId,
            name: file.name,
            size: file.size,
            type: file.type,
            status: isOverSize ? "error" : "success",
            progress: isOverSize ? 0 : 100,
            error: isOverSize ? `文件超出最大限制 ${formatBytes(maxSize!)}` : undefined,
            rawFile: file,
          };

          validFilesToAdd.push(uploadItem);

          if (!isOverSize && onUpload) {
            uploadItem.status = "uploading";
            uploadItem.progress = 20;
            Promise.resolve(onUpload(file))
              .then(() => {
                uploadItem.status = "success";
                uploadItem.progress = 100;
                updateFiles([...fileList, ...validFilesToAdd]);
              })
              .catch((err) => {
                uploadItem.status = "error";
                uploadItem.error = err?.message || "上传失败";
                updateFiles([...fileList, ...validFilesToAdd]);
              });
          }
        }

        updateFiles([...fileList, ...validFilesToAdd]);
      },
      [disabled, maxCount, fileList, maxSize, onUpload, updateFiles]
    );

    const handleDragOver = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!disabled) {
        setIsDragActive(true);
      }
    };

    const handleDragLeave = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragActive(false);
    };

    const handleDrop = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragActive(false);
      if (disabled) return;

      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        const droppedFiles = Array.from(e.dataTransfer.files);
        processAddedFiles(droppedFiles);
      }
    };

    const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        const selectedFiles = Array.from(e.target.files);
        processAddedFiles(selectedFiles);
        // 重置 input value 以允许重复选相同文件
        e.target.value = "";
      }
    };

    const handleRemoveFile = (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      const updated = fileList.filter((f) => f.id !== id);
      updateFiles(updated);
    };

    return (
      <div ref={ref} className={cn("w-full space-y-4", className)} {...props}>
        {/* 隐藏的文件输入 */}
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          onChange={handleFileInputChange}
          className="hidden"
          tabIndex={-1}
        />

        {/* 虚线边框拖拽投放区 */}
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          onClick={() => !disabled && inputRef.current?.click()}
          onKeyDown={(e) => {
            if (!disabled && (e.key === "Enter" || e.key === " ")) {
              inputRef.current?.click();
            }
          }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={cn(
            "relative flex flex-col items-center justify-center p-8 rounded-lg border-2 border-dashed transition-all cursor-pointer select-none",
            "border-border bg-card/40 hover:bg-muted/30 hover:border-primary/50",
            isDragActive && "border-primary bg-primary/5 scale-[0.99]",
            disabled && "cursor-not-allowed opacity-50 hover:bg-card/40 hover:border-border"
          )}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary mb-3">
            <UploadCloud className="h-6 w-6" />
          </div>
          <div className="text-sm font-medium text-foreground mb-1">{title}</div>
          {hint && <div className="text-xs text-muted-foreground max-w-sm text-center">{hint}</div>}
        </div>

        {/* 已上传/待上传文件列表 */}
        {fileList.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-muted-foreground uppercase px-1">
              文件列表 ({fileList.length})
            </div>
            <div className="divide-y divide-border rounded-md border border-border bg-card">
              {fileList.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between p-3 gap-3 text-sm hover:bg-accent/20 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="h-9 w-9 shrink-0 rounded bg-muted/60 flex items-center justify-center text-muted-foreground">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-foreground truncate max-w-[280px]">
                          {file.name}
                        </span>
                        <span className="text-xs text-muted-foreground shrink-0 font-mono">
                          ({formatBytes(file.size)})
                        </span>
                      </div>

                      {/* 上传进度条展示 */}
                      {file.status === "uploading" && (
                        <div className="flex items-center gap-2 mt-1.5 w-full max-w-md">
                          <Progress value={file.progress ?? 0} className="h-1.5 flex-1" />
                          <span className="text-xs text-muted-foreground font-mono w-9 text-right">
                            {file.progress ?? 0}%
                          </span>
                        </div>
                      )}

                      {/* 错误提示 */}
                      {file.status === "error" && file.error && (
                        <span className="text-xs text-destructive mt-0.5 flex items-center gap-1">
                          <AlertCircle className="h-3 w-3 shrink-0" />
                          {file.error}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 状态图标与移除操作 */}
                  <div className="flex items-center gap-2 shrink-0">
                    {file.status === "success" && (
                      <span className="inline-flex items-center text-xs font-medium text-status-success-fg gap-1">
                        <CheckCircle2 className="h-4 w-4" />
                        <span className="hidden sm:inline">已上传</span>
                      </span>
                    )}
                    {file.status === "uploading" && (
                      <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    )}
                    {!disabled && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        onClick={(e) => handleRemoveFile(file.id, e)}
                        title="移除文件"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }
);
Upload.displayName = "Upload";

export { Upload };
