import * as React from "react";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export interface AnimatedPresenceSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  open: boolean;
  durationEnterMs?: number;
  durationExitMs?: number;
  easing?: string;
  exitEasing?: string;
  offsetY?: number;
  scaleFrom?: number;
  transformOrigin?: string;
  children: React.ReactNode;
}

/**
 * 通用入退场动效容器（零第三方依赖，基于原生 CSS Transition + 延迟卸载）。
 * 适用于 MegaMenu、Popover、Dropdown、Dialog、Tooltip 等所有浮层表面。
 */
export function AnimatedPresenceSurface({
  open,
  durationEnterMs = 200,
  durationExitMs = 150,
  easing = "cubic-bezier(0.19, 1, 0.22, 1)",
  exitEasing = "ease-out",
  offsetY = -4,
  scaleFrom = 0.98,
  transformOrigin = "top center",
  className,
  style,
  children,
  ...rest
}: AnimatedPresenceSurfaceProps) {
  const initialOpenRef = React.useRef(open);
  const prevOpenRef = React.useRef(open);
  const [mounted, setMounted] = React.useState(open);
  const [visible, setVisible] = React.useState(open);
  const exitTimerRef = React.useRef<number | null>(null);
  const raf1Ref = React.useRef<number | null>(null);
  const raf2Ref = React.useRef<number | null>(null);

  React.useEffect(() => {
    const clearTimers = () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      if (raf1Ref.current !== null) {
        window.cancelAnimationFrame(raf1Ref.current);
        raf1Ref.current = null;
      }
      if (raf2Ref.current !== null) {
        window.cancelAnimationFrame(raf2Ref.current);
        raf2Ref.current = null;
      }
    };

    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = open;
    clearTimers();
    const reduced = prefersReducedMotion();

    if (open) {
      if (initialOpenRef.current) {
        initialOpenRef.current = false;
        setMounted(true);
        setVisible(true);
        return clearTimers;
      }
      if (wasOpen) {
        // 已经处于打开态且仅因 duration 等依赖变更重跑时，避免重复隐藏造成闪烁
        setMounted(true);
        setVisible(true);
        return clearTimers;
      }
      setMounted(true);
      if (reduced || durationEnterMs <= 0) {
        setVisible(true);
      } else {
        setVisible(false);
        raf1Ref.current = window.requestAnimationFrame(() => {
          raf2Ref.current = window.requestAnimationFrame(() => {
            setVisible(true);
          });
        });
      }
    } else {
      initialOpenRef.current = false;
      setVisible(false);
      const waitMs = reduced ? 0 : Math.max(0, durationExitMs);
      if (waitMs === 0) {
        setMounted(false);
      } else {
        exitTimerRef.current = window.setTimeout(() => {
          setMounted(false);
        }, waitMs);
      }
    }

    return clearTimers;
  }, [open, durationEnterMs, durationExitMs]);

  if (!mounted) return null;

  const reduced = prefersReducedMotion();
  const activeDuration = reduced ? 0 : visible ? durationEnterMs : durationExitMs;
  const activeEasing = visible ? easing : exitEasing;

  return (
    <div
      data-mdss-motion-surface="1"
      data-state={visible ? "open" : "closed"}
      className={className}
      style={{
        transformOrigin,
        opacity: visible ? 1 : 0,
        transform: visible
          ? "translate3d(0, 0, 0) scale(1)"
          : `translate3d(0, ${offsetY}px, 0) scale(${scaleFrom})`,
        transitionProperty: "opacity, transform",
        transitionDuration: `${activeDuration}ms`,
        transitionTimingFunction: activeEasing,
        willChange: "opacity, transform",
        ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  );
}

export interface SharedViewportMorphProps extends React.HTMLAttributes<HTMLDivElement> {
  activeKey: string;
  direction?: 1 | -1 | 0;
  durationMs?: number;
  easing?: string;
  slideDistancePx?: number;
  children: React.ReactNode;
}

/**
 * 通用共享视口变形与方向性轮换容器（零第三方依赖，基于 ResizeObserver + 原生 CSS Transition）。
 * 外层保持同一 DOM 节点平滑插值 width/height，内部依据 direction (1 | -1) 执行方向性滑入/滑出。
 * 适用于 MegaMenu 横向切换、Tabs 内容切换、SegmentedControl 面板轮换等场景。
 */
export function SharedViewportMorph({
  activeKey,
  direction = 1,
  durationMs = 220,
  easing = "cubic-bezier(0.19, 1, 0.22, 1)",
  slideDistancePx = 24,
  className,
  style,
  children,
  ...rest
}: SharedViewportMorphProps) {
  const contentRef = React.useRef<HTMLDivElement | null>(null);
  const latestChildrenRef = React.useRef<React.ReactNode>(children);
  latestChildrenRef.current = children;
  const lastRenderedRef = React.useRef<{ key: string; node: React.ReactNode }>({
    key: activeKey,
    node: children,
  });

  const [viewportSize, setViewportSize] = React.useState<{ width: number; height: number } | null>(null);
  const [exiting, setExiting] = React.useState<{ key: string; node: React.ReactNode; dir: number } | null>(null);
  const [slidePhase, setSlidePhase] = React.useState<"idle" | "prepare" | "active">("idle");
  const slideDirRef = React.useRef<number>(direction || 1);

  // 监测当前内容包裹层的真实宽高以驱动外层平滑 width/height 过渡
  React.useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;

    const measure = () => {
      const w = Math.ceil(el.offsetWidth);
      const h = Math.ceil(el.offsetHeight);
      if (w > 0 && h > 0) {
        setViewportSize((prev) => (prev && prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };

    measure();

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => measure());
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, [activeKey]);

  // 监听 activeKey 切换：在绘制前（useLayoutEffect）同步保存旧内容快照并进入 prepare 态，
  // 避免 useEffect 晚于首帧绘制导致新面板在 translateX(0) 闪现 1 帧再跳回滑入。
  React.useLayoutEffect(() => {
    const prev = lastRenderedRef.current;
    const nextNode = latestChildrenRef.current;
    if (prev.key !== activeKey) {
      const reduced = prefersReducedMotion();
      const dir = direction === 0 ? 1 : direction;
      slideDirRef.current = dir;
      lastRenderedRef.current = { key: activeKey, node: nextNode };

      if (!reduced && durationMs > 0) {
        setExiting({ key: prev.key, node: prev.node, dir });
        setSlidePhase("prepare");

        let raf2: number | null = null;
        const raf1 = window.requestAnimationFrame(() => {
          raf2 = window.requestAnimationFrame(() => {
            setSlidePhase("active");
          });
        });
        const cleanupTimer = window.setTimeout(() => {
          setExiting(null);
          setSlidePhase("idle");
        }, durationMs + 40);

        return () => {
          window.cancelAnimationFrame(raf1);
          if (raf2 !== null) window.cancelAnimationFrame(raf2);
          window.clearTimeout(cleanupTimer);
        };
      }
      setExiting(null);
      setSlidePhase("idle");
    } else {
      lastRenderedRef.current = { key: activeKey, node: nextNode };
    }
    return undefined;
  }, [activeKey, direction, durationMs]);

  const reduced = prefersReducedMotion();
  const effDur = reduced ? 0 : durationMs;
  const dist = Math.max(8, slideDistancePx);
  const curDir = slideDirRef.current || 1;

  const incomingStyle: React.CSSProperties =
    slidePhase === "prepare"
      ? {
          opacity: 0,
          transform: `translateX(${curDir * dist}px)`,
          transition: "none",
        }
      : slidePhase === "active"
        ? {
            opacity: 1,
            transform: "translateX(0px)",
            transitionProperty: "opacity, transform",
            transitionDuration: `${effDur}ms`,
            transitionTimingFunction: easing,
          }
        : {
            opacity: 1,
            transform: "translateX(0px)",
          };

  const exitingStyle: React.CSSProperties =
    slidePhase === "prepare"
      ? {
          opacity: 1,
          transform: "translateX(0px)",
          transition: "none",
        }
      : {
          opacity: 0,
          transform: `translateX(${-(exiting ? exiting.dir : curDir) * dist}px)`,
          transitionProperty: "opacity, transform",
          transitionDuration: `${effDur}ms`,
          transitionTimingFunction: easing,
        };

  return (
    <div
      data-mdss-motion-viewport="1"
      data-active-key={activeKey}
      className={className}
      style={{
        position: "relative",
        overflow: "hidden",
        ...(viewportSize
          ? {
              width: `${viewportSize.width}px`,
              height: `${viewportSize.height}px`,
            }
          : {}),
        transitionProperty: "width, height",
        transitionDuration: `${effDur}ms`,
        transitionTimingFunction: easing,
        ...style,
      }}
      {...rest}
    >
      {exiting && (
        <div
          key={`exit-${exiting.key}`}
          aria-hidden="true"
          data-mdss-motion-slide="exit"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "max-content",
            pointerEvents: "none",
            willChange: "opacity, transform",
            ...exitingStyle,
          }}
        >
          {exiting.node}
        </div>
      )}
      <div
        key={`enter-${activeKey}`}
        ref={contentRef}
        data-mdss-motion-slide="enter"
        style={{
          width: "max-content",
          willChange: "opacity, transform",
          ...incomingStyle,
        }}
      >
        {children}
      </div>
    </div>
  );
}
