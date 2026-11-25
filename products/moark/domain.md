# MoArk 业务词典 (`products/moark/domain.md`)

> 让 AI 像 MoArk 老员工一样懂业务，写出的页面字段、状态文案和示例数据全部贴近真实生产环境，不编造假大空文案。

## 1. 核心业务实体与术语

| 术语 | 含义 | 常见真实字段 / 示例 |
|---|---|---|
| **可用模型 (Available Models)** | 平台提供的开源/商业大模型推理服务 | `DeepSeek-R1`、`Qwen2.5-72B-Instruct`、`GLM-4-Plus`；价格如 `¥ 2.00 / 百万 Tokens`、`限时免费` |
| **Serverless API** | 按调用量计费的免运维模型接口 | 调用端点、上下文长度 `128K`、输入/输出单价、并发配额 `RPM / TPM` |
| **Token 资源包 (Token Packs)** | 预付费阶梯折扣包，带到期时间与消耗流水 | 包名称、总额度 `100,000,000 Tokens`、剩余额度、生效/到期时间、主从展开调用流水 |
| **用量监控 (Statistics)** | API 请求量、Token 消耗与延迟趋势监控 | `TTFT`（首字延迟，如 `320 ms`）、`TPS`（每秒输出 Token 数，如 `48.2 tok/s`）、总请求数、成功率 `99.94%` |
| **访问凭证 (API Keys)** | 调用平台 API 的 Bearer 密钥 | 名称、脱敏密钥 `sk-moark-****8f2a`、权限范围（只读 / 推理 / 全部）、创建时间、最后使用时间 |
| **算力实例 (Compute / Spec)** | 独占 GPU 推理或微调集群规格 | 卡型（`NVIDIA A100 80GB × 4`、`Ascend 910B × 8`）、按小时单价 `¥ 36.80 / 小时`、预估时长 `1~8760 小时` |
| **财务与发票 (Billing / Invoices)** | 账户余额、待开票金额与订单流水 | `¥ 12,450.00`（严格保留 2 位小数、千分位、等宽右对齐） |

## 2. 专属运行状态生命周期

MoArk 的推理端点与算力实例使用以下 6 种标准状态（区别于营销角标）：
1. `Running`（运行中）：绿色系（`--status-running-*`）
2. `Pending`（等待中 / 排队中）：琥珀黄（`--status-pending-*`）
3. `Processing`（构建中 / 初始化中 / 更新中）：天蓝色（`--status-processing-*`）
4. `Error`（异常中止 / 运行失败）：红色（`--status-error-*`）
5. `Paused`（已暂停 / 已停止）：中性灰（`--status-paused-*`）
6. `Scaled to Zero`（缩容至零，MoArk 专属）：靛紫色（`--status-scaled-to-zero-*`）

## 3. 营销导流角标（严禁与运行状态混用）

- `HOT`：红底白字（`--promo-hot-bg` / `--promo-hot-fg`）
- `推荐`：橙字浅橙底橙边框（`--promo-fg` / `--promo-bg` / `--promo-border`）
- `免费`：纯绿文字（`--promo-free-fg`）
