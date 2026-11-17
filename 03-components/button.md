# Button

shadcn/ui `button` 组件。Figma 组件集 `button`(node 1:85)+ 生产环境共同确认。

## 何时用 / 何时不用

- 用于触发一次性的主要动作(提交、确认、开始使用)。
- 一个页面 / 一个弹层内,`default`(实心深色)变体只用一次——见 AGENTS.md
  「每个页面只用一个主按钮」的规则。
- 次要/辅助动作改用 `outline`、`subtle` 或 `ghost`,不要把多个 `default`
  按钮堆在同一屏。
- 跳转到别处而非触发动作,优先用 `link` 变体而非 `default` 按钮。

## 默认变体

`default`(primary):实心蓝色底、白字(**primary = 蓝色** `--primary`,约 `#2563eb`)。

✅ **已与 Figma 原稿完全对齐**:Figma `button` 组件(node 1:85)已于 2026-11-11 同步修正,`default` 变体底色为 `--blue-600` (`#2563eb`),`hover` 态底色为 `--blue-700` (`#1d4ed8`),与生产环境及本规范 100% 一致。

## 变体与真实色值(浅色模式)

| 变体 | 默认态 | hover 态 | 文字色 | 可信度 |
|---|---|---|---|---|
| default / primary | `--primary` (#2563eb) | `--primary-hover` (#1d4ed8) | white | [confirmed] 已与 Figma 完全对齐 |
| destructive | `--red-500` (#ef4444) | `--red-600` (#dc2626) | white | [confirmed] 来自 Figma |
| outline | white + `--slate-200` 描边 | `--slate-100` (#f1f5f9) | `--slate-900` | [confirmed] 来自 Figma |
| subtle | `--slate-100` (#f1f5f9) | `--slate-200` (#e2e8f0) | `--slate-900` | [confirmed] 来自 Figma |
| ghost | transparent/white | `--slate-100` (#f1f5f9) | `--slate-900` | [confirmed] 来自 Figma |
| link | transparent | transparent | `--slate-900`,下划线 | [confirmed] 来自 Figma |

## 好例子

```tsx
// 页面唯一的主要动作
<Button>开始使用</Button>
<Button variant="outline">取消</Button>
```

## 坏例子

```tsx
// ❌ 同一屏幕两个 default 按钮,用户分不清谁是主要动作
<Button>保存</Button>
<Button>发布</Button>
```

## 状态

| 状态 | 表现 |
|---|---|
| hover | 见上表每个变体的 hover 列 |
| pressed | ⚠️ [draft] Figma 静态稿未见单独的 pressed 态,待确认 |
| loading | [confirmed] Figma 有专门的 `type=loading` 变体:维持 `default` 底色,文案替换为 "Loading" + 一个旋转指示器(具体动效参数未定,见 OPEN-QUESTIONS.md) |
| empty | 不适用(按钮不存在空状态) |
| disabled | ⚠️ [draft] Figma 静态稿未见,待确认 |
| error | 不适用于按钮本身;若动作失败,反馈应落在 toast/alert,而不是按钮自身变色 |

## 已拍板

- **primary = 蓝色**(2026-11-10)。Figma Button 组件当前实测是 slate-900,
  Figma 里另一个几乎未被引用的 Fill Style `ui/color/primary`(#6750a3,
  疑似 Material Design 3 遗留色)均已判定为非最终设计,不要再参考。
  建议请设计师同步更新 Figma 组件,避免未来又出现分歧。
