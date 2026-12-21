import * as echarts from "echarts/core";
import {
  LineChart,
  BarChart,
  PieChart,
  ScatterChart,
  RadarChart,
} from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  DataZoomComponent,
} from "echarts/components";
import { SVGRenderer, CanvasRenderer } from "echarts/renderers";
import type { EChartsCoreOption } from "echarts/core";

echarts.use([
  LineChart,
  BarChart,
  PieChart,
  ScatterChart,
  RadarChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  DataZoomComponent,
  SVGRenderer,
  CanvasRenderer,
]);

export { echarts };
export type { EChartsCoreOption };

export interface ResolvedChartTheme {
  palette: string[];
  textColor: string;
  mutedTextColor: string;
  borderColor: string;
  tooltipBg: string;
  tooltipText: string;
  tooltipBorder: string;
}

const DEFAULT_FALLBACK_PALETTE = [
  "hsl(221 83% 53%)",
  "hsl(262 83% 58%)",
  "hsl(160 84% 39%)",
  "hsl(38 92% 50%)",
  "hsl(0 84% 60%)",
];

function normalizeCssColorValue(raw: string, fallback: string): string {
  const val = (raw || "").trim();
  if (!val) return fallback;
  // 兼容 MDSS semantic.css 中裸 HSL 三元组写法（如 "221 83% 53%"）
  if (/^\d+(?:\.\d+)?\s+\d+(?:\.\d+)?%\s+\d+(?:\.\d+)?%(?:\s*\/\s*[\d.]+%?)?$/.test(val)) {
    return `hsl(${val})`;
  }
  return val;
}

function readCssVar(style: CSSStyleDeclaration | null, names: string[], fallback: string): string {
  if (!style) return fallback;
  for (const name of names) {
    const val = style.getPropertyValue(name).trim();
    if (val) return normalizeCssColorValue(val, fallback);
  }
  return fallback;
}

/**
 * 读取当前产品的图表配色主题：
 * - 若传入源站固定色盘 fixedPalette（源站图表写死固定色号时），优先直接沿用；
 * - 否则自动读取当前 DOM 的产品 Color Tokens（--chart-1..5 / --mdss-chart-1..5）。
 */
export function readChartThemeColors(fixedPalette?: string[]): ResolvedChartTheme {
  const style =
    typeof window !== "undefined" && typeof document !== "undefined"
      ? window.getComputedStyle(document.documentElement)
      : null;

  const cleanedFixed = Array.isArray(fixedPalette)
    ? fixedPalette.map((c) => (typeof c === "string" ? c.trim() : "")).filter(Boolean)
    : [];
  const palette = cleanedFixed.length > 0
    ? cleanedFixed
    : [1, 2, 3, 4, 5].map((i) =>
        readCssVar(
          style,
          [`--chart-${i}`, `--mdss-chart-${i}`],
          DEFAULT_FALLBACK_PALETTE[i - 1]
        )
      );

  const isDark =
    typeof document !== "undefined" &&
    (document.documentElement.classList.contains("dark") ||
      document.documentElement.getAttribute("data-theme") === "dark");

  return {
    palette,
    textColor: readCssVar(style, ["--foreground", "--el-text-color-primary"], isDark ? "#f8fafc" : "#0f172a"),
    mutedTextColor: readCssVar(style, ["--muted-foreground", "--el-text-color-secondary"], isDark ? "#94a3b8" : "#64748b"),
    borderColor: readCssVar(style, ["--border", "--el-border-color"], isDark ? "#334155" : "#e2e8f0"),
    tooltipBg: readCssVar(style, ["--popover", "--el-bg-color-overlay"], isDark ? "#1e293b" : "#ffffff"),
    tooltipText: readCssVar(style, ["--popover-foreground", "--el-text-color-primary"], isDark ? "#f8fafc" : "#0f172a"),
    tooltipBorder: readCssVar(style, ["--border", "--el-border-color"], isDark ? "#334155" : "#e2e8f0"),
  };
}

/**
 * 合并业务 ECharts option 与产品主题默认项：
 * - 默认关闭入场动画（避免 --verify-states 200ms 截图窗口截到半截图表）；
 * - 若业务未显式指定 color，自动注入产品 Color Tokens 或源站固定色盘。
 */
export function mergeChartOption(
  option: EChartsCoreOption,
  theme: ResolvedChartTheme,
  { disableAnimation = true }: { disableAnimation?: boolean } = {}
): EChartsCoreOption {
  const forceNoAnim =
    disableAnimation ||
    (typeof window !== "undefined" &&
      Boolean((window as unknown as Record<string, unknown>).__MDSS_DISABLE_CHART_ANIMATION__));

  const userTooltip =
    option.tooltip && typeof option.tooltip === "object" && !Array.isArray(option.tooltip)
      ? option.tooltip
      : null;

  const userLegend =
    option.legend && typeof option.legend === "object" && !Array.isArray(option.legend)
      ? (option.legend as Record<string, unknown>)
      : null;
  const userLegendTextStyle =
    userLegend && userLegend.textStyle && typeof userLegend.textStyle === "object"
      ? (userLegend.textStyle as Record<string, unknown>)
      : {};

  return {
    backgroundColor: "transparent",
    color: theme.palette,
    textStyle: {
      color: theme.mutedTextColor,
      fontFamily: "var(--font-sans, system-ui, -apple-system, sans-serif)",
    },
    ...option,
    ...(forceNoAnim ? { animation: false, animationDuration: 0, animationDurationUpdate: 0 } : {}),
    ...(userLegend
      ? {
          legend: {
            ...userLegend,
            textStyle: {
              color: theme.mutedTextColor,
              ...userLegendTextStyle,
            },
          },
        }
      : {}),
    ...(userTooltip
      ? {
          tooltip: {
            backgroundColor: theme.tooltipBg,
            borderColor: theme.tooltipBorder,
            borderWidth: 1,
            textStyle: {
              color: theme.tooltipText,
              fontSize: 12,
            },
            ...userTooltip,
          },
        }
      : {}),
  };
}
