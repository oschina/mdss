# 金账通 — 产品专属规矩 (rules.md)

> 本文件只记录本产品相对 `core/craft/` 通用底座的**差异与专属习惯**，通用 B 端铁律无需重复抄写。
> 平时验收发现 AI 哪条细节画得不对，运行 `node scripts/evolve-pack.js add-rule` 即可沉淀进来，以后永不再犯。

## 专属视觉与交互规矩
- **品牌主色约束**：全页唯一 Primary 主按钮严格使用本档案 `tokens.json` 编译出的 `bg-primary text-primary-foreground`，禁止硬写其他色阶。
- **财务冲销红字规范**（2026-11-25 沉淀）：冲销或退款负数金额必须显式保留负号（如 -¥ 3,200.00）并使用危险状态语义色 text-status-danger-fg *原因：财务复核时需一眼区分正负流水，防止误打款*
