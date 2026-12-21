"use client";

import * as React from "react";
import { cn } from "../../workbench/src/lib/utils";
import {
  echarts,
  readChartThemeColors,
  mergeChartOption,
  type EChartsCoreOption,
  type ResolvedChartTheme,
} from "./chart-core";

export { echarts, readChartThemeColors, mergeChartOption };
export type { EChartsCoreOption, ResolvedChartTheme };

export interface ProductChartProps {
  /** ECharts 配置项（默认自动注入产品 Color Tokens 与关闭入场动画） */
  option: EChartsCoreOption;
  /** 图表容器高度，默认 260px */
  height?: number | string;
  /** 源站写死固定色盘（仅当产品档案 charting.colorMode === 'fixed' 时传入） */
  fixedPalette?: string[];
  /** 渲染引擎：默认 svg（清晰且暗黑切换友好），大数据量可传 canvas */
  renderer?: "svg" | "canvas";
  /** 是否开启入场动画，默认 false 以兼容 200ms 截图窗口 */
  animation?: boolean;
  /** 外部容器类名 */
  className?: string;
}

export function ProductChart({
  option,
  height = 260,
  fixedPalette,
  renderer = "svg",
  animation = false,
  className,
}: ProductChartProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const instanceRef = React.useRef<echarts.ECharts | null>(null);
  const [themeRevision, setThemeRevision] = React.useState(0);

  // 监听暗黑模式切换，触发重读产品 Color Tokens 并重绘
  React.useEffect(() => {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(() => {
      setThemeRevision((v) => v + 1);
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  // 初始化实例、ResizeObserver 与卸载 dispose
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = echarts.init(el, undefined, { renderer });
    instanceRef.current = chart;

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        if (instanceRef.current && !instanceRef.current.isDisposed()) {
          instanceRef.current.resize();
        }
      });
      ro.observe(el);
    }

    return () => {
      if (ro) ro.disconnect();
      if (instanceRef.current && !instanceRef.current.isDisposed()) {
        instanceRef.current.dispose();
      }
      instanceRef.current = null;
    };
  }, [renderer]);

  // 合并产品主题色并更新图表配置（renderer 切换重建实例后同样重新应用）
  React.useEffect(() => {
    const chart = instanceRef.current;
    if (!chart || chart.isDisposed()) return;
    const theme = readChartThemeColors(fixedPalette);
    const merged = mergeChartOption(option, theme, { disableAnimation: !animation });
    chart.setOption(merged, { notMerge: true, lazyUpdate: false });
  }, [option, fixedPalette, animation, themeRevision, renderer]);

  return (
    <div
      ref={containerRef}
      className={cn("w-full", className)}
      style={{ height: typeof height === "number" ? `${height}px` : height }}
    />
  );
}
