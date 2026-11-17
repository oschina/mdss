import * as React from "react";
import { NavShell } from "@/blocks/nav-shell";
import { PageHeader } from "@/blocks/page-header";
import { ConfigSpecSelector, ConfigSpecItem } from "@/blocks/config-spec-selector";
import { Stepper, StepItem } from "@/components/ui/stepper";
import { Upload } from "@/components/ui/upload";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";

export function ProvisioningWizard() {
  const [currentStep, setCurrentStep] = React.useState(0);
  const [selectedSpecId, setSelectedSpecId] = React.useState("h800-8x");
  const [durationHours, setDurationHours] = React.useState(24);

  const steps: StepItem[] = [
    { title: "算力规格", description: "选择 GPU/CPU 硬件算力" },
    { title: "环境与权重", description: "上传自定义镜像与 LoRA 权重" },
    { title: "网络与安全", description: "配置端口与 VPC 虚拟私有网" },
    { title: "确认订单", description: "核验费用并即刻启动" },
  ];

  const specList: ConfigSpecItem[] = [
    {
      id: "h800-8x",
      name: "超大模型分布式推理集群",
      gpuModel: "NVIDIA H800 SXM5",
      gpuCount: 8,
      vramGb: 640,
      vCpu: 112,
      ramGb: 1024,
      hourlyPrice: 128.0,
      originalPrice: 150.0,
      isRecommended: true,
      badgeText: "推荐",
      description: "适用 70B+ 大模型全量精调与高并发低延时在线推理",
    },
    {
      id: "a100-4x",
      name: "通用多模态加速实例",
      gpuModel: "NVIDIA A100 NVLink",
      gpuCount: 4,
      vramGb: 320,
      vCpu: 64,
      ramGb: 512,
      hourlyPrice: 64.0,
      description: "适用视觉模型微调、语音转写与中规模模型生产部署",
    },
    {
      id: "rtx4090-2x",
      name: "轻量原型与小模型实验机",
      gpuModel: "NVIDIA RTX 4090",
      gpuCount: 2,
      vramGb: 48,
      vCpu: 32,
      ramGb: 128,
      hourlyPrice: 18.5,
      description: "适用个人开发者、LoRA 适配层训练与快速验证",
    },
  ];

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      alert("订单提交成功，算力实例正在极速分配中！");
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  return (
    <NavShell activePath="/market">
      <div className="space-y-6 pb-20 max-w-6xl mx-auto">
        <PageHeader
          title="创建并部署算力实例向导"
          description="按照流程逐步选择计算资源、配置权重环境并一键启动您的云端端点。"
        />

        {/* 1. 向导进度条 */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 shadow-sm">
          <Stepper
            steps={steps}
            currentStep={currentStep}
            onStepClick={(index) => setCurrentStep(index)}
            clickable
          />
        </div>

        {/* 2. 步骤分步内容 */}
        {currentStep === 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                第一步：选择硬件算力规格与预估租期
              </h3>
              <span className="text-xs text-slate-500">按需计费，支持随时停机释放</span>
            </div>
            <ConfigSpecSelector
              specs={specList}
              selectedId={selectedSpecId}
              onSelect={(spec) => setSelectedSpecId(spec.id)}
              durationHours={durationHours}
              onDurationChange={setDurationHours}
            />
          </section>
        )}

        {currentStep === 1 && (
          <section className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>第二步：上传自定义模型权重或配置文件</CardTitle>
                <CardDescription>
                  支持拖拽上传 PyTorch / Safetensors 权重、LoRA 适配包或 Docker 镜像配置脚本。
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Upload
                  accept=".safetensors,.bin,.pt,.json,.yaml"
                  maxSize={5120 * 1024 * 1024}
                  multiple
                />
              </CardContent>
            </Card>
          </section>
        )}

        {currentStep === 2 && (
          <section className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>第三步：网络协议与访问安全组</CardTitle>
                <CardDescription>
                  自动分配默认安全隔离的私有 VPC 网络通道与 HTTPS TLS 证书。
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 rounded-md border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/20 dark:border-emerald-800 text-sm text-emerald-800 dark:text-emerald-300 flex items-start gap-3">
                  <ShieldCheck className="h-5 w-5 flex-shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                  <div>
                    <h4 className="font-medium">企业级专用网络隔离已激活</h4>
                    <p className="text-xs mt-1 text-emerald-700 dark:text-emerald-400">
                      实例对外暴露端口默认仅限 API 网关受鉴权路由，阻断外网恶意嗅探。
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </section>
        )}

        {currentStep === 3 && (
          <section className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>第四步：核对配置与费用明细</CardTitle>
                <CardDescription>请仔细核对以下算力与配置明细，确认后将即刻预留算力节点。</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="grid grid-cols-2 gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div>
                    <span className="text-slate-500">已选算力规格：</span>
                    <span className="font-medium text-slate-900 dark:text-slate-100 ml-2">
                      {specList.find((s) => s.id === selectedSpecId)?.name}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">GPU 核心：</span>
                    <span className="font-mono text-slate-900 dark:text-slate-100 ml-2">
                      {specList.find((s) => s.id === selectedSpecId)?.gpuModel} ×{" "}
                      {specList.find((s) => s.id === selectedSpecId)?.gpuCount}
                    </span>
                  </div>
                </div>
                <div className="flex justify-between items-center pt-2">
                  <span className="text-slate-500">预估计费周期 ({durationHours} 小时)：</span>
                  <span className="text-xl font-bold font-mono text-blue-600">
                    ¥{" "}
                    {(
                      (specList.find((s) => s.id === selectedSpecId)?.hourlyPrice || 0) *
                      durationHours
                    ).toFixed(2)}
                  </span>
                </div>
              </CardContent>
            </Card>
          </section>
        )}

        {/* 3. 固定底部推进工具栏 */}
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 py-3.5 px-8 flex items-center justify-between shadow-md">
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500">
              当前步骤：{currentStep + 1} / {steps.length}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {currentStep > 0 && (
              <Button variant="outline" size="sm" onClick={handlePrev}>
                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                上一步
              </Button>
            )}
            <Button variant="default" size="sm" onClick={handleNext}>
              {currentStep === steps.length - 1 ? (
                <>
                  <CheckCircle2 className="mr-1.5 h-4 w-4" />
                  确认并即刻启动
                </>
              ) : (
                <>
                  下一步
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </NavShell>
  );
}

export default ProvisioningWizard;
