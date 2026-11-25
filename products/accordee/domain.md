# Accordee — 业务词典与领域语境 (domain.md)

> 产品简介：Accordee is a modern AI-assisted CRM application for B2B teams. Your team manages customers, contracts, and billing in one place, and the agents do the busywork.
> 提示：请产品经理与运营随时补充真实业务术语、状态流转与真实数据样例，让 AI 画出来的页面更懂业务。

## 核心业务术语与字段
| 术语 / 字段 | 业务含义与真实样例 |
|---|---|
| 核心实体 | （待产品经理补充：例如“工单 / 账单 / 合同 / 模型端点”） |
| 常见状态 | （待补充：例如“草稿 / 审批中 / 已生效 / 已作废”） |
| 合同编号 (Contract ID) | 年度企业合同唯一标识，格式如 CTR-2026-0148，列表中必须等宽字体且支持一键复制（1.8s 复位） |
| 年经常性收入 (ARR) | 年度订阅合同金额，统一千分位加两位小数（如 ,400.00），表格中严格等宽右对齐防折行 |
| 合同状态流 | 草稿 (Draft) → 审批中 (In Review) → 生效中 (Active) → 30天待续约 (Expiring Soon) / 已终止 (Churned) |

## 运营与文案约束
- 金额、单价与配额统一使用千分位与两位小数（如 `¥ 12,450.00`），表格中必须右对齐等宽字体。
- 严禁编造虚假性能或商业指标（如“10× 提速”“99.99% 满意度”）。
