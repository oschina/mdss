/**
 * MDSS 分层 Focus 契约与统一 Overlay 表面常量（零新依赖）
 * ============================================================
 * - CONTROL_FOCUS_RING: 表单输入/选择类控件（0 间距紧贴融合焦点环，杜绝白缝“游泳圈”）
 * - CONTROL_OPEN_RING: 浮层触发器展开态（0 间距紧贴融合，不压迫下拉面板）
 * - ACTION_FOCUS_RING: 动作触发类控件（仅键盘 focus-visible 触发 2px 外扩对比环）
 * - OVERLAY_SURFACE_CLASS: 所有弹出浮层统一表面（圆角、边框、底色、投影一致）
 */

export const CONTROL_FOCUS_RING =
  "focus:outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 focus:ring-offset-0 data-[force-focus=true]:border-ring data-[force-focus=true]:ring-2 data-[force-focus=true]:ring-ring/20 data-[force-focus=true]:ring-offset-0";

export const CONTROL_FOCUS_WITHIN_RING =
  "focus-within:outline-none focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20 focus-within:ring-offset-0 data-[force-focus=true]:border-ring data-[force-focus=true]:ring-2 data-[force-focus=true]:ring-ring/20 data-[force-focus=true]:ring-offset-0";

export const CONTROL_OPEN_RING =
  "data-[state=open]:border-ring data-[state=open]:ring-2 data-[state=open]:ring-ring/20 data-[state=open]:ring-offset-0";

export const ACTION_FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background data-[force-focus=true]:outline-none data-[force-focus=true]:ring-2 data-[force-focus=true]:ring-ring data-[force-focus=true]:ring-offset-2 data-[force-focus=true]:ring-offset-background";

export const OVERLAY_SURFACE_CLASS =
  "z-50 overflow-hidden rounded-popover border border-border bg-popover p-1 text-foreground shadow-med";
