/**
 * MDSS 全 Token 化分层 Focus 契约与统一 Overlay 表面常量（零风格硬编码 / 零新依赖）
 * ============================================================
 * 所有焦点态视觉完全由当前产品语义变量驱动（由代码仓库 / 官方 Storybook / 线上实测决定）：
 *   - --focus-border-color : 聚焦边框与焦环颜色（默认 hsl(var(--ring))）
 *   - --focus-input-shadow : 输入/选择控件聚焦光晕或外环（可为微光 / 实心粗环 / none）
 *   - --focus-ring-width   : 键盘 focus-visible 外环宽度（如 1px / 2px / 3px）
 *   - --focus-ring-offset  : 键盘 focus-visible 外环偏移（如 0px / 2px）
 *
 * - CONTROL_FOCUS_RING: 表单输入/选择类控件（0 间距紧贴融合，消费 --focus-border-color + --focus-input-shadow）
 * - CONTROL_FOCUS_WITHIN_RING: 复合输入容器（搜索框 / InputGroup / NumberInput）
 * - CONTROL_OPEN_RING: 浮层触发器展开态
 * - ACTION_FOCUS_RING: 动作触发类控件（仅键盘 focus-visible 触发，消费 --focus-ring-width / --focus-border-color / --focus-ring-offset）
 * - OVERLAY_SURFACE_CLASS: 所有弹出浮层统一表面（圆角、边框、底色、投影一致）
 */

export const CONTROL_FOCUS_RING =
  "focus:outline-none focus:ring-offset-0 focus:[border-color:var(--focus-border-color)] focus:[box-shadow:var(--focus-input-shadow)] data-[force-focus=true]:outline-none data-[force-focus=true]:ring-offset-0 data-[force-focus=true]:[border-color:var(--focus-border-color)] data-[force-focus=true]:[box-shadow:var(--focus-input-shadow)]";

export const CONTROL_FOCUS_WITHIN_RING =
  "focus-within:outline-none focus-within:ring-offset-0 focus-within:[border-color:var(--focus-border-color)] focus-within:[box-shadow:var(--focus-input-shadow)] data-[force-focus=true]:outline-none data-[force-focus=true]:ring-offset-0 data-[force-focus=true]:[border-color:var(--focus-border-color)] data-[force-focus=true]:[box-shadow:var(--focus-input-shadow)]";

export const CONTROL_OPEN_RING =
  "data-[state=open]:ring-offset-0 data-[state=open]:[border-color:var(--focus-border-color)] data-[state=open]:[box-shadow:var(--focus-input-shadow)]";

export const ACTION_FOCUS_RING =
  "focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)] data-[force-focus=true]:outline data-[force-focus=true]:[outline-width:var(--focus-ring-width)] data-[force-focus=true]:[outline-color:var(--focus-border-color)] data-[force-focus=true]:[outline-offset:var(--focus-ring-offset)]";

export const OVERLAY_SURFACE_CLASS =
  "z-50 overflow-hidden rounded-popover border border-border bg-popover p-1 text-foreground shadow-med";
