# 模板规范：算力选配与部署发布向导 (provisioning-wizard)

> **对应生产原稿**：Figma 官方业务原稿 `算力市场 / 容器配置`  
> **核心定位**：多步线性部署向导页面。聚合步骤条导航、GPU/CPU 规格卡片单选、阶梯计费时长计算、自定义权重拖拽上传与底部固定操作栏。

---

## 1. 结构与区块编排 (Blocks Composition)

```text
NavShell (全局双壳布局: 顶栏 60px 居中 + 侧边栏 40px 锁定项)
  └── PageHeader (标题、三级面包屑)
  └── Card (Stepper 步骤导航: 4 阶段线性推进，支持点击反查)
  └── Wizard Dynamic Body
        ├── Step 1: ConfigSpecSelector (规格卡片单选 + 时长实时联动)
        ├── Step 2: Upload (拖拽上传权重与脚本 + 进度条)
        ├── Step 3: Network Security (VPC 通道与 TLS 安全提示卡)
        └── Step 4: Summary Card (最终配置核验与金额汇总)
  └── Sticky Bottom Bar (固定底部操作栏: 上一步 + 唯一 Primary 下一步)
```

---

## 2. 必须遵守的 3 条核心铁律

1. **[向导单步唯一主推进]**：固定底部操作栏只允许“下一步 / 确认部署”为实心 Primary，上一步必须是 `outline`；
2. **[时长输入严格 [1, 8760] 钳制]**：小时输入框必须受控并具备安全范围保护，杜绝 0、负数或超大异常数字；
3. **[卡片内子事件绝对隔离]**：规格卡片内的操作（如“去创建/重试”）必须 `stopPropagation`，严禁触发外层卡片单选选中。

---

## 3. CLI 脚手架调用

```bash
# 复制脚手架至宿主项目
node MDSS/scripts/mdss-build.js template provisioning-wizard --scaffold src/pages/provisioning

# 输出极简空间骨架 (Prompt 注入模式)
node MDSS/scripts/mdss-build.js template provisioning-wizard --skeleton
```
