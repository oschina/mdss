# 03. 四层视觉语言与通用样式体系 (Tokens & Visual System)

> 为什么专业的企业级 B 端软件看起来秩序井然，而随意拼凑的页面总有廉价感？  
> 秘密在于**样式变量（Tokens）**：它把颜色、字体、间距、圆角变成一套“表达意图而非写死像素”的度量衡，让不同产品换一套档案就能一键换肤。

---

## 🎨 1. 四层样式规矩（换产品极轻、大产品也够用）

每个产品在 `products/<产品ID>/tokens.json` 中按以下 4 层组织样式，再由 `scripts/compile-pack.js` 自动编译生成 `generated/semantic.css`：

| 层级 | 大白话含义 | 必须填吗？ | 典型变量 |
|---|---|---|---|
| **1. 必填招牌层 (`required`)** | 决定产品第一眼品牌气质 | **必须填** | `--background`、`--foreground`、`--primary`、`--primary-foreground`、`--font-sans` |
| **2. 通用默认层 (`defaults`)** | 跨产品通用的状态红绿灯、圆角、间距与视觉密度标尺 | 可不填（底座自动兜底） | `--status-success-*`、`--radius`、`--control-height`、`--button-height`、`--sidebar-width`、`--font-weight-emphasis` |
| **3. 可选细分层 (`optional`)** | 卡片底色、侧边栏灰阶、柔和表面、弱化文字、细线边框 | 可不填（自动回退到招牌层） | `--card`、`--sidebar-bg`、`--sidebar-active`、`--surface-panel`、`--surface-subtle`、`--border`、`--border-hairline` |
| **4. 产品私房层 (`extensions`)** | 仅该产品独有的特殊语义 | 按需填写 | 如 MoArk 独有的 `--status-scaled-to-zero-*`（缩容至零）与 `promo-*` |

> **跨产品晋升机制**：当某个私有槽位在 **≥ 2 个不同产品**中反复出现时，运行 `node scripts/evolve-pack.js audit --all` 会自动提示将其提拔进通用底座 `core/defaults/`。

---

## 🌓 2. 通用状态语义与深浅双主题原则

- **业务意图重于色值**：组件代码里只写 `bg-primary`、`text-foreground`、`bg-surface-subtle`、`bg-status-success-bg text-status-success-fg`，绝不硬写 `bg-blue-600` 或 `text-slate-900`；
- **状态色严格克制**：绿（成功）、黄（警告/过渡）、红（高危/失败）、蓝（进行中）仅用于表达真实状态，绝不拿来当普通装饰；
- **深色模式不是简单反白**：深色模式下，页面背景降低对比度减少刺眼感，状态标签按需提高前景与背景对比度，确保弱光环境下依然 0.1 秒可辨。

---

## 🔢 3. 为什么金融、金额和配额必须“等宽靠右”？

这是 B 端表格最容易被忽略但极其关键的人机工效学细节：

```text
❌ 普通比例字体 · 居左对齐（小数点错位，扫视极费眼）：
¥ 1,111.11 元
¥ 88,888.88 元

✅ 等宽字体 (font-mono) · 靠右对齐 (text-right)：
  ¥  1,111.11 元
  ¥ 88,888.88 元
```

小数点与千分位纵向刀削般齐平，财务、运营和运维在核对成百上千行流水时不会看错位数。

---

## 📐 4. 空间网格、字体变量与圆角

- **4px 基准空间网格**：一切间距与高度从标准 4px 步进（`4 / 8 / 12 / 16 / 24 / 32px`）选取，杜绝 `13.5px`、`10px` 这类凭空造出的魔法数字；
- **字体走 CSS 变量**：全局绑定 `--font-sans` 与 `--font-mono`，不同产品切换字体只需改 `tokens.json`，无需改动 Tailwind 构建配置；
- **克制的圆角层级**：控件与按钮保持一致微圆角（`rounded-md`），卡片与弹窗用中圆角（`rounded-lg`），正圆（`rounded-full`）仅用于头像、胶囊标签与圆形快捷工具按钮。
