#!/usr/bin/env node

/**
 * MDSS Verify Render — 通用渲染态三层视觉与结构校验器
 * ============================================================
 * 适用于任意 Component / Block / Section / Page：
 *   L1 DOM 结构门禁（P0）：关键槽位、列数、菜单项数、SVG 图标覆盖率
 *   L2 ComputedStyle 数值门禁（P0/P1）：容器几何、浮层模式、圆角、阴影、Hover 差值
 *   L3 Pixel Diff 评估：使用 pngjs + pixelmatch 输出 actual.png / expected.png / diff.png
 *
 * 用法：
 *   node MDSS/scripts/verify-render.js <TSX或Story文件> --product <id> --snapshot <snapshot-id> [--state rest|open:Solutions] [--export <Story名>] [--out <目录>] [--json]
 */

const fs = require('fs');
const path = require('path');
const { startBarePreviewServer } = require('./preview-page');
const {
  loadPlaywrightCore,
  findChromeExecutable,
  extractSurfaceLayerStack,
  extractFullAuditNodesInDom,
  measureRealHoverDiff,
  computeColorDeltaE,
} = require('./browser-probe');
const { writeVerifyReceipt, readVerifyReceipts } = require('./lib/verify-receipts');

const REPO_ROOT = path.resolve(__dirname, '..');
const WORKBENCH_DIR = path.join(REPO_ROOT, 'workbench');
const PRODUCTS_DIR = process.env.MDSS_PRODUCTS_DIR
  ? path.resolve(process.env.MDSS_PRODUCTS_DIR)
  : path.join(REPO_ROOT, 'products');

function loadPixelLibs() {
  const pngPath = path.join(WORKBENCH_DIR, 'node_modules', 'pngjs');
  const pmPath = path.join(WORKBENCH_DIR, 'node_modules', 'pixelmatch');
  const { PNG } = require(pngPath);
  const pixelmatchMod = require(pmPath);
  const pixelmatch = typeof pixelmatchMod === 'function' ? pixelmatchMod : pixelmatchMod.default;
  return { PNG, pixelmatch };
}

function parsePx(val) {
  if (typeof val === 'number') return val;
  if (!val) return null;
  const m = String(val).match(/-?[\d.]+/);
  return m ? parseFloat(m[0]) : null;
}

/**
 * L1 DOM 结构门禁（纯函数，支持离线单元测试）
 */
function evaluateL1DomStructure(spec, actual, stateKey = 'rest') {
  const checks = [];
  const addCheck = (id, severity, passed, expected, got, message) => {
    checks.push({ layer: 'L1', id, severity, passed: Boolean(passed), expected, actual: got, message });
  };

  if (!actual || !actual.rootPresent) {
    addCheck('root-present', 'P0', false, 'visible root element', 'missing', '渲染页面中未找到目标组件根元素');
    return { passed: false, p0Count: 1, p1Count: 0, checks };
  }
  addCheck('root-present', 'P0', true, 'visible', 'visible', '目标根元素正常渲染');

  const slots = (spec && spec.slots) || {};
  if (spec && spec.id === 'app-shell') {
    if (stateKey === 'rest') {
      const expActions = Array.isArray(slots.headerActions) ? slots.headerActions : [];
      if (expActions.length > 0) {
        const gotCount = actual.headerActionCount || 0;
        addCheck(
          'header-actions-count',
          'P0',
          gotCount >= expActions.length,
          `>= ${expActions.length}`,
          String(gotCount),
          gotCount >= expActions.length
            ? `顶栏右侧动作区按钮齐全 (${gotCount}/${expActions.length})`
            : `顶栏右侧动作区缺失按钮（期望 >= ${expActions.length}，实测 ${gotCount}）`
        );
      }
      if (slots.navTrigger && slots.navTrigger.hasIcon) {
        const hasTrigSvg = Boolean(actual.navTriggerHasSvg);
        addCheck(
          'nav-trigger-svg',
          'P0',
          hasTrigSvg,
          'true',
          String(hasTrigSvg),
          hasTrigSvg ? '导航触发器包含真实矢量图标' : '导航触发器缺失矢量图标'
        );
      }
    } else if (stateKey.startsWith('open:')) {
      const triggerName = stateKey.slice('open:'.length);
      const panelSpec = slots.submenuPanels && slots.submenuPanels[triggerName];
      addCheck(
        'submenu-visible',
        'P0',
        Boolean(actual.panelVisible),
        'visible',
        actual.panelVisible ? 'visible' : 'hidden',
        actual.panelVisible ? `下拉面板 "${triggerName}" 已正常展开` : `下拉面板 "${triggerName}" 未展开或不可见`
      );
      if (panelSpec) {
        const expCols = (panelSpec.columns || []).length;
        const expItems = (panelSpec.columns || []).reduce((s, c) => s + (c.items || []).length, 0);
        const expIcons = (panelSpec.columns || []).reduce(
          (s, c) => s + (c.items || []).filter((it) => Boolean(it.iconRef)).length,
          0
        );
        const gotCols = actual.panelColumnCount || 0;
        const gotItems = actual.panelItemCount || 0;
        const gotIcons = actual.panelIconCount || 0;

        addCheck(
          'submenu-columns',
          'P0',
          gotCols === expCols,
          String(expCols),
          String(gotCols),
          gotCols === expCols
            ? `下拉面板列数完全一致 (${gotCols} 列)`
            : `下拉面板列数不一致（期望 ${expCols} 列，实测 ${gotCols} 列）`
        );
        addCheck(
          'submenu-items',
          'P0',
          gotItems >= expItems,
          `>= ${expItems}`,
          String(gotItems),
          gotItems >= expItems
            ? `下拉菜单项齐全 (${gotItems}/${expItems})`
            : `下拉菜单项缺失（期望 >= ${expItems}，实测 ${gotItems}）`
        );
        if (expIcons > 0) {
          const ratio = gotIcons / expIcons;
          addCheck(
            'submenu-icon-coverage',
            'P0',
            ratio >= 0.85,
            `>= ${Math.ceil(expIcons * 0.85)} (${expIcons})`,
            String(gotIcons),
            ratio >= 0.85
              ? `下拉菜单 SVG 图标覆盖达标 (${gotIcons}/${expIcons})`
              : `下拉菜单 SVG 图标严重缺失（期望 ${expIcons}，实测 ${gotIcons}）`
          );
        }
      }
    }
  } else if (spec && spec.kind === 'block') {
    if (stateKey.startsWith('open:')) {
      const triggerName = stateKey.slice('open:'.length);
      const panelSpec = slots.dropdownPanels && slots.dropdownPanels[triggerName];
      addCheck(
        'dropdown-visible',
        'P0',
        Boolean(actual.panelVisible),
        'visible',
        actual.panelVisible ? 'visible' : 'hidden',
        actual.panelVisible
          ? `业务区块下拉浮层 "${triggerName}" 已正常展开`
          : `业务区块下拉浮层 "${triggerName}" 未展开或不可见`
      );
      if (panelSpec && Array.isArray(panelSpec.items) && panelSpec.items.length > 0) {
        const expItems = panelSpec.items.length;
        const gotItems = actual.panelItemCount || 0;
        addCheck(
          'dropdown-items',
          'P0',
          gotItems >= expItems,
          `>= ${expItems}`,
          String(gotItems),
          gotItems >= expItems
            ? `业务区块下拉菜单项齐全 (${gotItems}/${expItems})`
            : `业务区块下拉菜单项缺失（期望 >= ${expItems}，实测 ${gotItems}）`
        );
      }
    } else if (stateKey === 'rest') {
      const expSvgRefs = Array.isArray(spec.svgRefs) ? spec.svgRefs : [];
      if (expSvgRefs.length > 0 && typeof actual.blockSvgCount === 'number') {
        const ok = actual.blockSvgCount > 0 || Boolean(actual.hasIconFont);
        addCheck(
          'block-svg-coverage',
          'P0',
          ok,
          '>= 1 svg (or icon-font)',
          actual.hasIconFont ? `icon-font (svg=${actual.blockSvgCount})` : String(actual.blockSvgCount),
          ok
            ? actual.hasIconFont && actual.blockSvgCount === 0
              ? '业务区块采用源站图标字体渲染（兼容放行）'
              : `业务区块矢量图标正常渲染 (${actual.blockSvgCount} 个)`
            : `业务区块缺失矢量图标（源站采集 ${expSvgRefs.length} 个 SVG，本地实测 0 个且未检测到图标字体）`
        );
      }
    }
  }

  const p0Count = checks.filter((c) => !c.passed && c.severity === 'P0').length;
  const p1Count = checks.filter((c) => !c.passed && c.severity === 'P1').length;
  return { passed: p0Count === 0, p0Count, p1Count, checks };
}

/**
 * L2 ComputedStyle 数值门禁（纯函数，支持离线单元测试）
 */
function evaluateL2ComputedStyles(spec, actual, stateKey = 'rest') {
  const checks = [];
  const addCheck = (id, severity, passed, expected, got, message) => {
    checks.push({ layer: 'L2', id, severity, passed: Boolean(passed), expected, actual: got, message });
  };

  if (!actual || !actual.rootPresent) {
    return { passed: false, p0Count: 1, p1Count: 0, checks };
  }

  const appendTypographyChecks = (expTypo, gotTypo) => {
    if (!expTypo || typeof expTypo !== 'object') return;
    const expTitleFs = parsePx(expTypo.titleFontSize ?? expTypo.fontSize);
    const expDescFs = parsePx(expTypo.descFontSize);
    const expIcon = parsePx(expTypo.iconSize);
    const hasExpected = expTitleFs !== null || expDescFs !== null || (expIcon !== null && expIcon > 0);
    if (!hasExpected) return;

    if (!gotTypo || typeof gotTypo !== 'object') {
      addCheck(
        'item-typography-missing',
        'P0',
        false,
        `title=${expTitleFs ?? '-'}px, desc=${expDescFs ?? '-'}px, icon=${expIcon ?? '-'}px`,
        'missing',
        '源站声明了槽位排版规格，但本地渲染未能采集到对应的排版/图标度量'
      );
      return;
    }

    const gotTitleFs = parsePx(gotTypo.titleFontSize ?? gotTypo.fontSize);
    if (expTitleFs !== null) {
      if (gotTitleFs === null) {
        addCheck(
          'item-title-font-size',
          'P0',
          false,
          `${expTitleFs}px (±1px)`,
          'missing',
          `槽位标题字号缺失（源站 ${expTitleFs}px，本地未实测到标题文本）`
        );
      } else {
        const diff = Number(Math.abs(gotTitleFs - expTitleFs).toFixed(2));
        const ok = diff <= 1;
        addCheck(
          'item-title-font-size',
          'P0',
          ok,
          `${expTitleFs}px (±1px)`,
          `${gotTitleFs}px`,
          ok
            ? `菜单项标题字号吻合 (${gotTitleFs}px, 源站 ${expTitleFs}px)`
            : `菜单项标题字号偏差过大（源站 ${expTitleFs}px，本地 ${gotTitleFs}px，差值 ${diff}px > 1px）`
        );
      }
    }

    const gotDescFs = parsePx(gotTypo.descFontSize);
    if (expDescFs !== null) {
      if (gotDescFs === null) {
        addCheck(
          'item-desc-font-size',
          'P0',
          false,
          `${expDescFs}px (±1px)`,
          'missing',
          `槽位描述字号缺失（源站 ${expDescFs}px，本地未实测到描述文本）`
        );
      } else {
        const diff = Number(Math.abs(gotDescFs - expDescFs).toFixed(2));
        const ok = diff <= 1;
        addCheck(
          'item-desc-font-size',
          'P0',
          ok,
          `${expDescFs}px (±1px)`,
          `${gotDescFs}px`,
          ok
            ? `菜单项描述字号吻合 (${gotDescFs}px, 源站 ${expDescFs}px)`
            : `菜单项描述字号偏差过大（源站 ${expDescFs}px，本地 ${gotDescFs}px，差值 ${diff}px > 1px）`
        );
      }
    }

    const gotIcon = parsePx(gotTypo.iconSize);
    if (expIcon !== null && expIcon > 0) {
      if (gotIcon === null) {
        addCheck(
          'item-icon-size',
          'P0',
          false,
          `${expIcon}px (±3px)`,
          'missing',
          `槽位主图标缺失（源站 ${expIcon}px，本地未实测到主图标）`
        );
      } else {
        const diff = Number(Math.abs(gotIcon - expIcon).toFixed(2));
        const ok = diff <= 3;
        addCheck(
          'item-icon-size',
          'P0',
          ok,
          `${expIcon}px (±3px)`,
          `${gotIcon}px`,
          ok
            ? `菜单项图标尺寸吻合 (${gotIcon}px, 源站 ${expIcon}px)`
            : `菜单项图标尺寸偏差过大（源站 ${expIcon}px，本地 ${gotIcon}px，差值 ${diff}px > 3px）`
        );
      }
    }
  };

  const slots = (spec && spec.slots) || {};
  if (spec && spec.id === 'app-shell') {
    if (stateKey === 'rest' && slots.container) {
      const expH = parsePx(slots.container.height);
      const gotH = parsePx(actual.headerHeight);
      if (expH && gotH) {
        const diff = Math.abs(gotH - expH);
        addCheck(
          'header-height',
          'P0',
          diff <= 8,
          `${expH}px (±8px)`,
          `${gotH}px`,
          diff <= 8 ? `顶栏高度吻合 (${gotH}px)` : `顶栏高度偏差过大（期望 ${expH}px，实测 ${gotH}px）`
        );
      }
      const expMw = parsePx(slots.container.maxWidth);
      const gotW = parsePx(actual.containerWidth);
      if (expMw && gotW) {
        // 在 1440 视口下，1480px 容器实际宽度应占满视口（>= 1360px），不再被 max-w-6xl(1152px) 截窄
        const targetMin = Math.min(expMw, 1440) - 80;
        const ok = gotW >= targetMin;
        addCheck(
          'container-width',
          'P0',
          ok,
          `>= ${targetMin}px (spec maxWidth=${expMw}px)`,
          `${gotW}px`,
          ok ? `顶栏容器宽度符合预期 (${gotW}px)` : `顶栏容器过窄（实测 ${gotW}px，疑似仍使用 max-w-6xl）`
        );
      }
      const expNavFs = parsePx(slots.navTrigger && slots.navTrigger.restStyles && slots.navTrigger.restStyles.fontSize);
      const gotNavFs = parsePx(actual.navTriggerFontSize);
      if (expNavFs !== null && gotNavFs !== null) {
        const diff = Number(Math.abs(gotNavFs - expNavFs).toFixed(2));
        const ok = diff <= 1;
        addCheck(
          'nav-trigger-font-size',
          'P0',
          ok,
          `${expNavFs}px (±1px)`,
          `${gotNavFs}px`,
          ok
            ? `顶栏导航触发器字号吻合 (${gotNavFs}px, 源站 ${expNavFs}px)`
            : `顶栏导航触发器字号偏差过大（源站 ${expNavFs}px，本地 ${gotNavFs}px，差值 ${diff}px > 1px）`
        );
      }
      const firstTextAction = Array.isArray(slots.headerActions)
        ? slots.headerActions.find((a) => a && a.kind !== 'icon-button' && a.variant !== 'icon' && a.styles && a.styles.fontSize)
        : null;
      const expActFs = parsePx(firstTextAction && firstTextAction.styles && firstTextAction.styles.fontSize);
      const gotActFs = parsePx(actual.headerActionFontSize);
      if (expActFs !== null && gotActFs !== null) {
        const diff = Number(Math.abs(gotActFs - expActFs).toFixed(2));
        const ok = diff <= 1;
        addCheck(
          'header-action-font-size',
          'P0',
          ok,
          `${expActFs}px (±1px)`,
          `${gotActFs}px`,
          ok
            ? `顶栏动作按钮字号吻合 (${gotActFs}px, 源站 ${expActFs}px)`
            : `顶栏动作按钮字号偏差过大（源站 ${expActFs}px，本地 ${gotActFs}px，差值 ${diff}px > 1px）`
        );
      }
    } else if (stateKey.startsWith('open:')) {
      const triggerName = stateKey.slice('open:'.length);
      const panelSpec = slots.submenuPanels && slots.submenuPanels[triggerName];
      if (panelSpec && actual.panelVisible) {
        const vpW = (spec.viewport && spec.viewport.width) || 1440;
        const gotMode = actual.panelWidth && actual.panelWidth <= vpW - 32 ? 'floating-card' : 'full-width';
        const expMode = panelSpec.mode || 'full-width';
        addCheck(
          'panel-mode',
          'P0',
          gotMode === expMode,
          expMode,
          `${gotMode} (${actual.panelWidth || 0}px)`,
          gotMode === expMode
            ? `下拉浮层形态匹配 (${gotMode})`
            : `下拉浮层形态不匹配（期望 ${expMode}，实测 ${gotMode} width=${actual.panelWidth}px）`
        );

        const expRadius = parsePx(panelSpec.panelStyles && panelSpec.panelStyles.borderRadius);
        const gotRadius = parsePx(actual.panelBorderRadius);
        if (expMode === 'floating-card' && expRadius && expRadius > 0) {
          const ok = gotRadius !== null && gotRadius >= 4;
          addCheck(
            'panel-radius',
            'P1',
            ok,
            `${expRadius}px`,
            `${gotRadius ?? 0}px`,
            ok ? `浮层圆角已生效 (${gotRadius}px)` : `浮层缺失圆角（期望 ${expRadius}px，实测 ${gotRadius ?? 0}px）`
          );
        }

        if (expMode === 'floating-card' && panelSpec.panelStyles && panelSpec.panelStyles.boxShadow && panelSpec.panelStyles.boxShadow !== 'none') {
          const hasShadow = Boolean(actual.panelBoxShadow && actual.panelBoxShadow !== 'none');
          addCheck(
            'panel-shadow',
            'P1',
            hasShadow,
            'non-none shadow',
            actual.panelBoxShadow || 'none',
            hasShadow ? '浮层阴影已生效' : '浮层缺失阴影'
          );
        }

        // 检查 Surface 层叠数（P0：源站 >= 2 层而本地仅 1 层直接阻断）
        const stateSpecObj = (spec.states && spec.states[stateKey]) || {};
        const expSurfaceLayers = Array.isArray(panelSpec.surfaceLayers)
          ? panelSpec.surfaceLayers
          : Array.isArray(stateSpecObj.surfaceLayers)
            ? stateSpecObj.surfaceLayers
            : null;
        const expLayerCount = expSurfaceLayers
          ? expSurfaceLayers.length
          : panelSpec.panelStyles && panelSpec.panelStyles.hasInnerFrame
            ? 2
            : 1;
        if (expLayerCount >= 2 && typeof actual.panelSurfaceLayerCount === 'number') {
          const ok = actual.panelSurfaceLayerCount >= 2;
          addCheck(
            'panel-surface-layers',
            'P0',
            ok,
            `>= 2 layers (source=${expLayerCount})`,
            `${actual.panelSurfaceLayerCount} layer(s)`,
            ok
              ? `下拉面板已还原多层嵌套视觉外框 (${actual.panelSurfaceLayerCount} 层)`
              : `下拉面板丢失双层嵌套视觉外框（源站 ${expLayerCount} 层，本地仅 ${actual.panelSurfaceLayerCount} 层）`
          );
        }

        // 检查菜单项 Hover 标题是否误染橙色（当源站实测不变色时）
        if (panelSpec.itemHoverStyles && panelSpec.itemHoverStyles.titleColorChanged === false && actual.itemHoverCheck) {
          const titleUnchanged = actual.itemHoverCheck.titleColorChanged === false;
          addCheck(
            'item-hover-title-color',
            'P0',
            titleUnchanged,
            'title color unchanged on hover',
            titleUnchanged ? 'unchanged' : 'changed',
            titleUnchanged ? '菜单项 Hover 标题保持深色，符合源站实测' : '菜单项 Hover 标题意外变色（与源站实测不符）'
          );
        }

        // 检查菜单项真实指针 Hover 背景色 ΔE 色差与局部圆角（P0）
        const expHover =
          (panelSpec.interactionDiffs && panelSpec.interactionDiffs.menuItemHover) ||
          (stateSpecObj.interactionDiffs && stateSpecObj.interactionDiffs.menuItemHover) ||
          panelSpec.itemHoverStyles ||
          null;
        if (expHover && actual.itemHoverCheck) {
          if (typeof expHover.deltaE === 'number' && expHover.deltaE >= 1.5 && typeof actual.itemHoverCheck.deltaE === 'number') {
            const hasVisibleHover = actual.itemHoverCheck.deltaE >= 1.2;
            const hexDiff =
              expHover.backgroundColorHex && actual.itemHoverCheck.backgroundColorHex
                ? computeColorDeltaE(expHover.backgroundColorHex, actual.itemHoverCheck.backgroundColorHex)
                : 0;
            const colorClose = hexDiff <= 12;
            const ok = hasVisibleHover && colorClose;
            addCheck(
              'item-hover-bg-deltaE',
              'P0',
              ok,
              `deltaE >= 1.2 & close to ${expHover.backgroundColorHex || expHover.backgroundColor} (source ΔE=${expHover.deltaE})`,
              `bg=${actual.itemHoverCheck.backgroundColorHex || actual.itemHoverCheck.backgroundColor} (local ΔE=${actual.itemHoverCheck.deltaE}, diffFromSource=${hexDiff})`,
              ok
                ? `菜单项真实 Hover 背景色清晰可见且与源站色差吻合 (local ΔE=${actual.itemHoverCheck.deltaE}, diff=${hexDiff})`
                : !hasVisibleHover
                  ? `菜单项真实 Hover 背景无可见变化（local ΔE=${actual.itemHoverCheck.deltaE}，源站 ΔE=${expHover.deltaE}）`
                  : `菜单项真实 Hover 背景色与源站偏差过大（源站 ${expHover.backgroundColorHex} vs 本地 ${actual.itemHoverCheck.backgroundColorHex}, ΔE=${hexDiff}）`
            );
          }

          const expItemRadius = parsePx(expHover.borderRadius);
          const gotItemRadius = parsePx(actual.itemHoverCheck.borderRadius);
          if (expItemRadius !== null && gotItemRadius !== null && expItemRadius <= 24) {
            const notPillMismatch = gotItemRadius < 999 && Math.abs(gotItemRadius - expItemRadius) <= 8;
            addCheck(
              'item-hover-radius',
              'P0',
              notPillMismatch,
              `${expItemRadius}px (non-pill)`,
              `${gotItemRadius}px`,
              notPillMismatch
                ? `菜单项局部圆角匹配 (${gotItemRadius}px)`
                : `菜单项圆角严重失真（源站 ${expItemRadius}px，本地 ${gotItemRadius}px，疑似误用 9999px 药丸圆角）`
            );
          }
        }

        // 检查菜单项槽位排版字号与图标尺寸（P0）
        const expItemTypo = panelSpec.itemTypography || stateSpecObj.typography || null;
        const gotItemTypo = actual.itemTypography || actual.typography || null;
        appendTypographyChecks(expItemTypo, gotItemTypo);
      }
    }
  } else if (spec && spec.states && spec.states[stateKey]) {
    const expBox = spec.states[stateKey].boundingBox;
    const gotH = parsePx(actual.rootHeight);
    if (expBox && expBox.height > 0 && gotH) {
      const ratio = Math.abs(gotH - expBox.height) / expBox.height;
      addCheck(
        'root-height-ratio',
        'P1',
        ratio <= 0.25,
        `${expBox.height}px (±25%)`,
        `${gotH}px`,
        ratio <= 0.25 ? `区块高度在合理容差内 (${gotH}px)` : `区块高度偏差超过 25%（期望 ${expBox.height}px，实测 ${gotH}px）`
      );
    }
    const expGenericTypo = spec.states[stateKey].typography || spec.typography || null;
    const gotGenericTypo = actual.itemTypography || actual.typography || null;
    appendTypographyChecks(expGenericTypo, gotGenericTypo);

    // 业务 Block 二级 Tab 真实指针 Hover 校验（P0）
    const stateSpecObj = spec.states[stateKey] || {};
    const expTabHover =
      stateKey === 'rest' &&
      stateSpecObj.interactionDiffs &&
      stateSpecObj.interactionDiffs.tabHover
        ? stateSpecObj.interactionDiffs.tabHover
        : null;
    if (expTabHover && typeof expTabHover.deltaE === 'number' && expTabHover.deltaE >= 1.5 && !actual.tabHoverCheck) {
      addCheck(
        'tab-hover-missing',
        'P0',
        false,
        `visible non-active tab with hover ΔE >= 1.2 (source ΔE=${expTabHover.deltaE})`,
        'missing',
        `源站二级 Tab 具备明显 Hover 反馈（ΔE=${expTabHover.deltaE}），但本地业务区块未找到可交互的非激活态 Tab 节点`
      );
    } else if (expTabHover && actual.tabHoverCheck) {
      if (
        typeof expTabHover.deltaE === 'number' &&
        expTabHover.deltaE >= 1.5 &&
        typeof actual.tabHoverCheck.deltaE === 'number'
      ) {
        const hasVisibleHover = actual.tabHoverCheck.deltaE >= 1.2;
        const hexDiff =
          expTabHover.backgroundColorHex && actual.tabHoverCheck.backgroundColorHex
            ? computeColorDeltaE(expTabHover.backgroundColorHex, actual.tabHoverCheck.backgroundColorHex)
            : 0;
        const colorClose = hexDiff <= 14;
        const ok = hasVisibleHover && colorClose;
        addCheck(
          'tab-hover-bg-deltaE',
          'P0',
          ok,
          `deltaE >= 1.2 & close to ${expTabHover.backgroundColorHex || expTabHover.backgroundColor} (source ΔE=${expTabHover.deltaE})`,
          `bg=${actual.tabHoverCheck.backgroundColorHex || actual.tabHoverCheck.backgroundColor} (local ΔE=${actual.tabHoverCheck.deltaE}, diffFromSource=${hexDiff})`,
          ok
            ? `二级 Tab 真实 Hover 背景色清晰可见且与源站吻合 (local ΔE=${actual.tabHoverCheck.deltaE}, diff=${hexDiff})`
            : !hasVisibleHover
              ? `二级 Tab 真实 Hover 背景无可见变化（local ΔE=${actual.tabHoverCheck.deltaE}，源站 ΔE=${expTabHover.deltaE}）`
              : `二级 Tab 真实 Hover 背景色与源站偏差过大（源站 ${expTabHover.backgroundColorHex} vs 本地 ${actual.tabHoverCheck.backgroundColorHex}, ΔE=${hexDiff}）`
        );
      }

      const expTabRadius = parsePx(expTabHover.borderRadius);
      const gotTabRadius = parsePx(actual.tabHoverCheck.borderRadius);
      if (expTabRadius !== null && gotTabRadius !== null && expTabRadius <= 24) {
        const notPillMismatch = gotTabRadius < 999 && Math.abs(gotTabRadius - expTabRadius) <= 8;
        addCheck(
          'tab-hover-radius',
          'P0',
          notPillMismatch,
          `${expTabRadius}px (non-pill)`,
          `${gotTabRadius}px`,
          notPillMismatch
            ? `二级 Tab Hover 局部圆角匹配 (${gotTabRadius}px)`
            : `二级 Tab Hover 圆角失真（源站 ${expTabRadius}px，本地 ${gotTabRadius}px）`
        );
      }
    }
  }

  const p0Count = checks.filter((c) => !c.passed && c.severity === 'P0').length;
  const p1Count = checks.filter((c) => !c.passed && c.severity === 'P1').length;
  return { passed: p0Count === 0, p0Count, p1Count, checks };
}

/**
 * L4 动效门禁（纯函数，支持离线单元测试）
 * 校验入退场（enter/exit）的 opacity/transform 动画、共享视口 width/height 过渡与方向性 translateX 轮换。
 */
function evaluateL4Motion(spec, motionMetrics, options = {}) {
  const checks = [];
  const addCheck = (id, severity, passed, expected, got, message) => {
    checks.push({ layer: 'L4', id, severity, passed: Boolean(passed), expected, actual: got, message });
  };

  if (!motionMetrics) {
    if (options.required) {
      addCheck(
        'motion-probe-failed',
        'P0',
        false,
        'valid L4 motion probe metrics',
        'null (probe failed or returned empty)',
        'L4 动效探针执行失败或未返回有效结果，拒绝静默放行'
      );
      return { available: false, passed: false, p0Count: 1, p1Count: 0, checks };
    }
    return { available: false, passed: true, p0Count: 0, p1Count: 0, checks };
  }

  const transSpec = (spec && spec.transitions) || {};
  const enter = motionMetrics.enter || {};
  const exit = motionMetrics.exit || {};
  const sw = motionMetrics.switch || null;

  const enterProps = Array.isArray(enter.properties) ? enter.properties : [];
  const enterOk = Boolean(enter.detected) && enterProps.some((p) => p === 'opacity' || p === 'transform');
  addCheck(
    'motion-enter',
    'P0',
    enterOk,
    'detected with opacity/transform',
    `detected=${Boolean(enter.detected)}, props=[${enterProps.join(',')}] (${enter.durationMs || 0}ms)`,
    enterOk ? `入场动效生效 (${enterProps.join(', ')}, ${enter.durationMs || 0}ms)` : '未检测到有效的入场 opacity/transform 动效'
  );

  const exitProps = Array.isArray(exit.properties) ? exit.properties : [];
  const exitOk = Boolean(exit.detected) && exitProps.some((p) => p === 'opacity' || p === 'transform');
  addCheck(
    'motion-exit',
    'P0',
    exitOk,
    'detected with opacity/transform',
    `detected=${Boolean(exit.detected)}, props=[${exitProps.join(',')}] (${exit.durationMs || 0}ms)`,
    exitOk ? `退场动效生效 (${exitProps.join(', ')}, ${exit.durationMs || 0}ms)` : '未检测到有效的退场 opacity/transform 动效'
  );

  const shouldCheckSwitch = Boolean(
    sw &&
      (sw.tested ||
        (transSpec.switch && (transSpec.switch.sharedViewportMorph || transSpec.switch.directionalSlide)))
  );
  if (shouldCheckSwitch) {
    const morphProps = Array.isArray(sw.morphProperties) ? sw.morphProperties : [];
    const viewportOk =
      sw.viewportPreserved !== false &&
      (Boolean(sw.sharedViewportMorph) || morphProps.some((p) => p === 'width' || p === 'height'));
    addCheck(
      'motion-switch-viewport',
      'P0',
      viewportOk,
      'shared viewport preserved + width/height transition',
      `preserved=${sw.viewportPreserved !== false}, morph=${Boolean(sw.sharedViewportMorph)}, props=[${morphProps.join(',')}]`,
      viewportOk
        ? `横向切换共享视口保持挂载并触发尺寸过渡 (${morphProps.join(', ') || 'width,height'})`
        : '横向切换未保持共享视口或缺少 width/height 平滑过渡'
    );

    const slideOk = Boolean(sw.directionalSlide);
    addCheck(
      'motion-switch-slide',
      'P0',
      slideOk,
      'directional translateX slide animation',
      `directionalSlide=${slideOk}, props=[${(sw.properties || []).join(',')}]`,
      slideOk ? '横向切换方向性内容滑入/滑出动效生效' : '横向切换缺失方向性 translateX 内容轮换动效'
    );
  }

  const p0Count = checks.filter((c) => !c.passed && c.severity === 'P0').length;
  const p1Count = checks.filter((c) => !c.passed && c.severity === 'P1').length;
  return { available: true, passed: p0Count === 0, p0Count, p1Count, checks };
}

/**
 * 在不禁用 CSS 动画的前提下，通过 document.getAnimations({ subtree: true }) 实测本地渲染组件的 enter / switch / exit 动效。
 */
async function probeLocalMotionInPage(page, spec) {
  const submenuPanels = (spec && spec.slots && spec.slots.submenuPanels) || {};
  const panelNames = Object.keys(submenuPanels);
  if (panelNames.length === 0) return null;

  // 移除 bare 预览模式注入的动画禁用样式，在不禁用 CSS 动画的通道下实测真实过渡
  await page
    .evaluate(() => {
      const disableTag = document.getElementById('mdss-bare-disable-motion');
      if (disableTag && disableTag.parentNode) disableTag.parentNode.removeChild(disableTag);
    })
    .catch(() => {});

  const findTrigger = async (label) =>
    page
      .evaluate((lbl) => {
        const header = document.querySelector('header, [role="banner"]');
        if (!header) return null;
        const btn = Array.from(header.querySelectorAll('nav button, nav a')).find(
          (el) => (el.textContent || '').replace(/\s+/g, ' ').trim() === lbl
        );
        if (!btn) return null;
        const r = btn.getBoundingClientRect();
        return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
      }, label)
      .catch(() => null);

  const startRec = async (maxMs = 460) =>
    page
      .evaluate((limitMs) => {
        const state = { animations: [], done: false };
        const seen = new Set();
        const startTs = performance.now();
        const tick = () => {
          if (state.done) return;
          const anims = typeof document.getAnimations === 'function' ? document.getAnimations({ subtree: true }) : [];
          for (const anim of anims) {
            try {
              const target = anim.effect && anim.effect.target;
              if (!target || target.nodeType !== 1) continue;
              const isMotionNode = Boolean(
                target.closest('[role="menu"], [data-mdss-motion-surface], [data-mdss-motion-viewport], [data-mdss-motion-slide]')
              );
              if (!isMotionNode) continue;
              const timing = anim.effect.getTiming ? anim.effect.getTiming() : {};
              const kf = anim.effect.getKeyframes ? anim.effect.getKeyframes() : [];
              const props = new Set();
              if (anim.transitionProperty) props.add(anim.transitionProperty);
              for (const f of kf) {
                for (const k of Object.keys(f)) {
                  if (!['offset', 'computedOffset', 'easing', 'composite'].includes(k)) props.add(k);
                }
              }
              const role = target.hasAttribute('data-mdss-motion-viewport')
                ? 'viewport'
                : target.hasAttribute('data-mdss-motion-slide')
                  ? target.getAttribute('data-mdss-motion-slide')
                  : target.hasAttribute('data-mdss-motion-surface')
                    ? 'surface'
                    : 'other';
              const key = `${role}|${Array.from(props).sort().join(',')}|${timing.duration}`;
              if (!seen.has(key)) {
                seen.add(key);
                state.animations.push({
                  role,
                  properties: Array.from(props),
                  durationMs: typeof timing.duration === 'number' ? Math.round(timing.duration) : 0,
                  easing: timing.easing || 'ease',
                  transforms: kf.map((f) => f.transform).filter(Boolean),
                });
              }
            } catch {
              // ignore
            }
          }
          if (performance.now() - startTs < limitMs) {
            requestAnimationFrame(tick);
          }
        };
        requestAnimationFrame(tick);
        window.__mdssStopVerifyMotion = () => {
          state.done = true;
          return state;
        };
      }, maxMs)
      .catch(() => {});

  const stopRec = async () =>
    page
      .evaluate(() => {
        if (typeof window.__mdssStopVerifyMotion === 'function') {
          const out = window.__mdssStopVerifyMotion();
          delete window.__mdssStopVerifyMotion;
          return out;
        }
        return null;
      })
      .catch(() => null);

  const summarize = (rec) => {
    const props = new Set();
    let maxDur = 0;
    for (const a of (rec && rec.animations) || []) {
      for (const p of a.properties || []) props.add(p);
      if (a.durationMs > maxDur) maxDur = a.durationMs;
    }
    return {
      detected: props.size > 0 && maxDur > 0,
      properties: Array.from(props),
      durationMs: maxDur,
      animations: (rec && rec.animations) || [],
    };
  };

  // 先复位到关闭态
  await page.mouse.move(4, 4);
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(320);

  const pos0 = await findTrigger(panelNames[0]);
  if (!pos0) return null;

  // 1. Enter
  await startRec(380);
  await page.mouse.move(pos0.cx, pos0.cy);
  await page.waitForTimeout(320);
  const enterRes = summarize(await stopRec());

  // 2. Switch (若存在第 2 个面板)
  let switchRes = null;
  if (panelNames.length >= 2) {
    const pos1 = await findTrigger(panelNames[1]);
    if (pos1) {
      const beforeBox = await page
        .evaluate(() => {
          const card = document.querySelector('[data-slot="submenu-card"]');
          window.__mdssVerifyCardRef = card;
          if (!card) return null;
          const r = card.getBoundingClientRect();
          return { width: Math.round(r.width), height: Math.round(r.height) };
        })
        .catch(() => null);
      await startRec(380);
      await page.mouse.move(pos1.cx, pos1.cy, { steps: 4 });
      await page.waitForTimeout(340);
      const swRec = await stopRec();
      const swSum = summarize(swRec);
      const afterInfo = await page
        .evaluate(() => {
          const cur = document.querySelector('[data-slot="submenu-card"]');
          const ok = Boolean(cur && cur === window.__mdssVerifyCardRef);
          delete window.__mdssVerifyCardRef;
          const r = cur ? cur.getBoundingClientRect() : null;
          return {
            viewportPreserved: ok,
            box: r ? { width: Math.round(r.width), height: Math.round(r.height) } : null,
          };
        })
        .catch(() => ({ viewportPreserved: false, box: null }));
      const viewportPreserved = Boolean(afterInfo && afterInfo.viewportPreserved);
      const sizeChanged = Boolean(
        beforeBox &&
          afterInfo &&
          afterInfo.box &&
          (Math.abs(beforeBox.width - afterInfo.box.width) >= 4 || Math.abs(beforeBox.height - afterInfo.box.height) >= 4)
      );

      const morphProperties = swSum.properties.filter((p) => p === 'width' || p === 'height');
      const hasViewportTransition = await page
        .evaluate(() => {
          const vp = document.querySelector('[data-mdss-motion-viewport="1"]');
          if (!vp) return false;
          const cs = getComputedStyle(vp);
          return cs.transitionProperty.includes('width') || cs.transitionProperty.includes('height');
        })
        .catch(() => false);

      // 严禁仅靠纯 opacity 淡入淡出冒充方向性滑入/滑出：必须捕获真实 transform / translate 位移动画
      const hasSlideAnim = swSum.animations.some(
        (a) =>
          (a.role === 'enter' || a.role === 'exit') &&
          a.properties.some((p) => p === 'transform' || p === 'translate')
      );

      // 当两个面板尺寸确实不同时，必须由 getAnimations 真实捕获 width/height 过渡；仅当尺寸本就相同时允许 fallback
      const sharedViewportMorph = sizeChanged
        ? viewportPreserved && morphProperties.length > 0
        : morphProperties.length > 0 || (viewportPreserved && hasViewportTransition);

      switchRes = {
        tested: true,
        viewportPreserved,
        sharedViewportMorph,
        morphProperties: morphProperties.length > 0 ? morphProperties : !sizeChanged && hasViewportTransition ? ['width', 'height'] : [],
        directionalSlide: hasSlideAnim,
        properties: swSum.properties,
        durationMs: swSum.durationMs,
      };
    }
  }

  // 3. Exit（留足 150ms 防抖 + 150ms 退场动画窗口）
  await startRec(480);
  await page.mouse.move(4, 4);
  await page.waitForTimeout(440);
  const exitRes = summarize(await stopRec());

  return {
    enter: { detected: enterRes.detected, properties: enterRes.properties, durationMs: enterRes.durationMs },
    exit: { detected: exitRes.detected, properties: exitRes.properties, durationMs: exitRes.durationMs },
    ...(switchRes ? { switch: switchRes } : {}),
  };
}

/**
 * 将源 PNG 绘制到目标尺寸画布（左上对齐，空白填白），避免尺寸不同导致 pixelmatch 抛错。
 */
function normalizePngToCanvas(PNG, srcPng, width, height) {
  if (srcPng.width === width && srcPng.height === height) return srcPng;
  const out = new PNG({ width, height });
  out.data.fill(255);
  for (let y = 0; y < Math.min(srcPng.height, height); y++) {
    for (let x = 0; x < Math.min(srcPng.width, width); x++) {
      const si = (y * srcPng.width + x) * 4;
      const di = (y * width + x) * 4;
      out.data[di] = srcPng.data[si];
      out.data[di + 1] = srcPng.data[si + 1];
      out.data[di + 2] = srcPng.data[si + 2];
      out.data[di + 3] = srcPng.data[si + 3];
    }
  }
  return out;
}

/**
 * 6 维全量节点 1:1 对齐审计引擎（纯函数，支持离线单元测试）
 * 覆盖：漏项/多余项、平级排列方向与 Y 漂移、逐节点文字色彩 ΔE > 10、逐节点字号 > 1px、顶部分割线/四向边框缺失、行数偏移。
 */
function evaluateFullNodeAudit(
  expectedNodes,
  actualNodes,
  expectedSiblingGroups = [],
  actualSiblingGroups = [],
  options = {}
) {
  const checks = [];
  const addCheck = (id, severity, passed, expected, got, message, details = null) => {
    checks.push({
      layer: 'Audit',
      id,
      severity,
      passed: Boolean(passed),
      expected,
      actual: got,
      message,
      ...(details ? { details } : {}),
    });
  };

  const expTextNodes = Array.isArray(expectedNodes)
    ? expectedNodes.filter((n) => n && n.kind === 'text' && String(n.text || '').trim().length > 0)
    : [];
  if (expTextNodes.length === 0) {
    return { available: false, passed: true, p0Count: 0, p1Count: 0, matchedCount: 0, expectedCount: 0, actualCount: 0, checks };
  }

  const actTextNodes = Array.isArray(actualNodes)
    ? actualNodes.filter((n) => n && n.kind === 'text' && String(n.text || '').trim().length > 0)
    : [];

  const normText = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const isRedactedMatch = (expTxt, actTxt) => {
    if (!expTxt.includes('[REDACTED_')) return false;
    if (expTxt === '[REDACTED_EMAIL]') {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(actTxt);
    }
    if (expTxt === '[REDACTED_PHONE]') {
      return /^\+?[\d\s-]{7,18}$/.test(actTxt) && (actTxt.match(/\d/g) || []).length >= 7;
    }
    // 混合文本中内嵌脱敏占位符时按模式匹配
    const escaped = expTxt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = escaped
      .replace(/\\\[REDACTED_EMAIL\\\]/g, '[^\\s@]+@[^\\s@]+\\.[^\\s@]+')
      .replace(/\\\[REDACTED_PHONE\\\]/g, '\\+?[\\d\\s-]{7,18}');
    return new RegExp(`^${pattern}$`, 'i').test(actTxt);
  };
  const colorDeltaThreshold = typeof options.colorDeltaThreshold === 'number' ? options.colorDeltaThreshold : 10;
  const fontSizeTolerance = typeof options.fontSizeTolerance === 'number' ? options.fontSizeTolerance : 1;
  const siblingYSpreadMax = typeof options.siblingYSpreadMax === 'number' ? options.siblingYSpreadMax : 14;

  // 1:1 按归一化文本匹配（同名文本按 relBox 欧氏距离最近匹配，兼容脱敏占位符语义匹配）
  const usedActIdx = new Set();
  const matchedPairs = [];
  const missingNodes = [];

  for (const exp of expTextNodes) {
    const expTxt = normText(exp.text);
    const expLow = expTxt.toLowerCase();
    let bestIdx = -1;
    let bestDist = Infinity;

    for (let i = 0; i < actTextNodes.length; i++) {
      if (usedActIdx.has(i)) continue;
      const act = actTextNodes[i];
      const actTxt = normText(act.text);
      if (actTxt === expTxt || actTxt.toLowerCase() === expLow || isRedactedMatch(expTxt, actTxt)) {
        const dx = ((act.relBox && act.relBox.x) || 0) - ((exp.relBox && exp.relBox.x) || 0);
        const dy = ((act.relBox && act.relBox.y) || 0) - ((exp.relBox && exp.relBox.y) || 0);
        const dist = Math.hypot(dx, dy) + (actTxt === expTxt ? 0 : 5);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
    }

    if (bestIdx >= 0) {
      usedActIdx.add(bestIdx);
      matchedPairs.push({ exp, act: actTextNodes[bestIdx] });
    } else {
      missingNodes.push(exp);
    }
  }

  const extraNodes = actTextNodes.filter((_, i) => !usedActIdx.has(i));

  // 1. 漏项（P0）
  addCheck(
    'audit-missing-nodes',
    'P0',
    missingNodes.length === 0,
    `${expTextNodes.length} text nodes`,
    missingNodes.length === 0
      ? `${matchedPairs.length}/${expTextNodes.length} matched`
      : `missing ${missingNodes.length}: ${missingNodes.slice(0, 8).map((n) => n.text).join(', ')}`,
    missingNodes.length === 0
      ? `全量文本节点 1:1 齐全 (${matchedPairs.length}/${expTextNodes.length})`
      : `发现 ${missingNodes.length} 个源站文本节点缺失：${missingNodes.slice(0, 8).map((n) => `"${n.text}"`).join('、')}`,
    missingNodes.length > 0 ? missingNodes.slice(0, 12).map((n) => ({ text: n.text, role: n.role })) : null
  );

  // 2. 多余项（P0）
  if (extraNodes.length > 0) {
    addCheck(
      'audit-extra-nodes',
      'P0',
      false,
      '0 extra nodes',
      `${extraNodes.length} extra: ${extraNodes.slice(0, 6).map((n) => n.text).join(', ')}`,
      `本地存在 ${extraNodes.length} 个源站未出现的额外文本节点：${extraNodes.slice(0, 6).map((n) => `"${n.text}"`).join('、')}`,
      extraNodes.slice(0, 12).map((n) => ({ text: n.text, role: n.role }))
    );
  }

  // 3. 逐节点文字色彩 ΔE > 10（P0）
  const colorMismatches = [];
  for (const { exp, act } of matchedPairs) {
    const expHex = exp.styles && exp.styles.colorHex;
    const actHex = act.styles && act.styles.colorHex;
    if (!expHex || !actHex) continue;
    const dE = computeColorDeltaE(expHex, actHex);
    if (dE > colorDeltaThreshold) {
      colorMismatches.push({
        text: exp.text,
        role: exp.role || 'text',
        expectedHex: expHex,
        actualHex: actHex,
        deltaE: dE,
      });
    }
  }
  addCheck(
    'audit-text-color-mismatch',
    'P0',
    colorMismatches.length === 0,
    `all matched nodes ΔE <= ${colorDeltaThreshold}`,
    colorMismatches.length === 0
      ? `0 mismatches (${matchedPairs.length} checked)`
      : `${colorMismatches.length} mismatches (e.g. "${colorMismatches[0].text}": ${colorMismatches[0].expectedHex} -> ${colorMismatches[0].actualHex}, ΔE=${colorMismatches[0].deltaE})`,
    colorMismatches.length === 0
      ? `全量 ${matchedPairs.length} 个文本节点文字色彩层次全部吻合 (ΔE <= ${colorDeltaThreshold})`
      : `发现 ${colorMismatches.length} 个节点文字颜色偏离 (ΔE > ${colorDeltaThreshold})：${colorMismatches
          .slice(0, 6)
          .map((m) => `"${m.text}"[${m.role}](源站 ${m.expectedHex} vs 本地 ${m.actualHex}, ΔE=${m.deltaE})`)
          .join('；')}`,
    colorMismatches.length > 0 ? colorMismatches.slice(0, 12) : null
  );

  // 4. 逐节点字号偏差 > 1px（P0）
  const fontSizeMismatches = [];
  for (const { exp, act } of matchedPairs) {
    const expFs = parsePx(exp.styles && exp.styles.fontSize);
    const actFs = parsePx(act.styles && act.styles.fontSize);
    if (expFs === null || actFs === null) continue;
    const diff = Number(Math.abs(actFs - expFs).toFixed(2));
    if (diff > fontSizeTolerance) {
      fontSizeMismatches.push({
        text: exp.text,
        role: exp.role || 'text',
        expected: `${expFs}px`,
        actual: `${actFs}px`,
        diffPx: diff,
      });
    }
  }
  addCheck(
    'audit-font-size-mismatch',
    'P0',
    fontSizeMismatches.length === 0,
    `all matched nodes |ΔfontSize| <= ${fontSizeTolerance}px`,
    fontSizeMismatches.length === 0
      ? `0 mismatches`
      : `${fontSizeMismatches.length} mismatches (e.g. "${fontSizeMismatches[0].text}": ${fontSizeMismatches[0].expected} vs ${fontSizeMismatches[0].actual})`,
    fontSizeMismatches.length === 0
      ? `全量文本节点字号均在 ±${fontSizeTolerance}px 容差内`
      : `发现 ${fontSizeMismatches.length} 个节点字号偏差超过 ${fontSizeTolerance}px：${fontSizeMismatches
          .slice(0, 6)
          .map((m) => `"${m.text}"(${m.expected} vs ${m.actual})`)
          .join('；')}`,
    fontSizeMismatches.length > 0 ? fontSizeMismatches.slice(0, 12) : null
  );

  // 5. 水平平级行组排列方向、Y 坐标漂移与顶部分割线（P0）
  const expGroups = Array.isArray(expectedSiblingGroups) ? expectedSiblingGroups : [];
  const actGroups = Array.isArray(actualSiblingGroups) ? actualSiblingGroups : [];
  if (expGroups.length > 0) {
    const layoutIssues = [];
    const dividerIssues = [];
    const matchedByText = new Map();
    for (const pair of matchedPairs) {
      const k = normText(pair.exp.text).toLowerCase();
      if (!matchedByText.has(k)) matchedByText.set(k, []);
      matchedByText.get(k).push(pair);
    }

    for (let gi = 0; gi < expGroups.length; gi++) {
      const eg = expGroups[gi];
      const egItems = Array.isArray(eg.items) ? eg.items : [];
      if (egItems.length < 2) continue;
      const actMatched = [];
      for (const item of egItems) {
        const list = matchedByText.get(normText(item.text).toLowerCase());
        if (list && list.length > 0) {
          let chosen = list[0].act;
          if (list.length > 1 && (item.relBox || item.x !== undefined)) {
            const itemBox = item.relBox || item;
            let bestDist = Infinity;
            for (const pair of list) {
              const eb = pair.exp && pair.exp.relBox;
              if (!eb) continue;
              const d = Math.hypot((eb.x || 0) - (itemBox.x || 0), (eb.y || 0) - (itemBox.y || 0));
              if (d < bestDist) {
                bestDist = d;
                chosen = pair.act;
              }
            }
          }
          actMatched.push(chosen);
        }
      }

      if (actMatched.length >= 2) {
        const ys = actMatched.map((n) => (n.relBox ? n.relBox.y : 0));
        const ySpread = Math.max(...ys) - Math.min(...ys);
        if (ySpread > siblingYSpreadMax) {
          layoutIssues.push({
            groupIndex: gi,
            items: egItems.map((i) => i.text),
            ySpread,
            reason: `水平平级行组在本地发生竖排/折行（Y 极差 ${ySpread}px > ${siblingYSpreadMax}px）`,
          });
        }
      }

      if (eg.hasTopDivider) {
        const egTextSet = new Set(egItems.map((i) => normText(i.text).toLowerCase()));
        const matchingActGroup = actGroups.find((ag) => {
          const agItems = Array.isArray(ag.items) ? ag.items : [];
          const overlap = agItems.filter((i) => egTextSet.has(normText(i.text).toLowerCase())).length;
          return overlap >= Math.min(2, egItems.length);
        });
        const anyNodeBorderTop = actMatched.some(
          (n) => n.styles && n.styles.borderTop && n.styles.borderTop !== 'none'
        );
        const hasDivider = Boolean((matchingActGroup && matchingActGroup.hasTopDivider) || anyNodeBorderTop);
        if (!hasDivider) {
          dividerIssues.push({
            groupIndex: gi,
            items: egItems.map((i) => i.text),
          });
        }
      }
    }

    addCheck(
      'audit-sibling-layout-mismatch',
      'P0',
      layoutIssues.length === 0,
      `all ${expGroups.length} horizontal sibling group(s) aligned (ySpread <= ${siblingYSpreadMax}px)`,
      layoutIssues.length === 0 ? 'aligned' : `${layoutIssues.length} group(s) broken (ySpread=${layoutIssues[0].ySpread}px)`,
      layoutIssues.length === 0
        ? `全部 ${expGroups.length} 个水平平级行组保持单行水平对齐`
        : layoutIssues.map((x) => `${x.reason}：[${x.items.slice(0, 5).join(' / ')}]`).join('；'),
      layoutIssues.length > 0 ? layoutIssues : null
    );

    if (expGroups.some((g) => g.hasTopDivider)) {
      addCheck(
        'audit-divider-missing',
        'P0',
        dividerIssues.length === 0,
        'top divider present above horizontal footer/group',
        dividerIssues.length === 0 ? 'present' : `missing on ${dividerIssues.length} group(s)`,
        dividerIssues.length === 0
          ? '水平底栏/平级行组顶部分割线完整呈现'
          : `缺失水平底栏/平级行组顶部分割线：[${dividerIssues[0].items.slice(0, 5).join(' / ')}]`
      );
    }
  }

  // 5b. 逐节点四向边框缺失（P0：源站节点明确存在四向边框但本地全部丢失）
  const borderSides = ['borderTop', 'borderRight', 'borderBottom', 'borderLeft'];
  const borderMismatches = [];
  for (const { exp, act } of matchedPairs) {
    const expSt = exp.styles || {};
    const actSt = act.styles || {};
    const expHasAnyBorder = borderSides.some((side) => expSt[side] && expSt[side] !== 'none');
    if (!expHasAnyBorder) continue;
    const actHasAnyBorder = borderSides.some((side) => actSt[side] && actSt[side] !== 'none');
    if (!actHasAnyBorder) {
      const missingSides = borderSides.filter((side) => expSt[side] && expSt[side] !== 'none');
      borderMismatches.push({
        text: exp.text,
        role: exp.role || 'text',
        missingSides,
      });
    }
  }
  if (borderMismatches.length > 0) {
    addCheck(
      'audit-border-missing',
      'P0',
      false,
      'bordered nodes preserve visible border',
      `${borderMismatches.length} node(s) missing border`,
      `发现 ${borderMismatches.length} 个带边框节点在本地缺失四向边框：${borderMismatches
        .slice(0, 6)
        .map((m) => `"${m.text}"(缺 ${m.missingSides.join('/')})`)
        .join('；')}`,
      borderMismatches.slice(0, 12)
    );
  }

  // 5c. 文本防贴边净距校验（P0：源站明确留有底部呼吸间距 insets.bottom >= 8px，本地却 <= 2px 紧贴容器底边）
  const edgeFlushIssues = [];
  for (const { exp, act } of matchedPairs) {
    const expBot = exp.insets && typeof exp.insets.bottom === 'number' ? exp.insets.bottom : null;
    const actBot = act.insets && typeof act.insets.bottom === 'number' ? act.insets.bottom : null;
    if (expBot !== null && actBot !== null && expBot >= 8 && actBot <= 2) {
      edgeFlushIssues.push({
        text: exp.text,
        role: exp.role || 'text',
        expectedBottomInset: expBot,
        actualBottomInset: actBot,
      });
    }
  }
  if (edgeFlushIssues.length > 0) {
    addCheck(
      'audit-edge-flush',
      'P0',
      false,
      'bottom inset preserved (>= 4px when source >= 8px)',
      `${edgeFlushIssues.length} node(s) flush against bottom edge`,
      `发现 ${edgeFlushIssues.length} 个文本节点紧贴容器底边线（缺底边距）：${edgeFlushIssues
        .slice(0, 6)
        .map((m) => `"${m.text}"(源 ${m.expectedBottomInset}px → 本地 ${m.actualBottomInset}px)`)
        .join('；')}`,
      edgeFlushIssues.slice(0, 12)
    );
  }

  // 6. 严重折行行数偏移（P1）
  const lineDrifts = [];
  for (const { exp, act } of matchedPairs) {
    const expLines = (exp.styles && exp.styles.lineCount) || 1;
    const actLines = (act.styles && act.styles.lineCount) || 1;
    if (Math.abs(actLines - expLines) >= 2) {
      lineDrifts.push({ text: exp.text, expectedLines: expLines, actualLines: actLines });
    }
  }
  if (lineDrifts.length > 0) {
    addCheck(
      'audit-line-count-drift',
      'P1',
      false,
      '|ΔlineCount| < 2',
      `${lineDrifts.length} node(s) wrapped differently`,
      `发现 ${lineDrifts.length} 个文本节点折行行数明显偏差：${lineDrifts
        .slice(0, 5)
        .map((d) => `"${d.text}"(${d.expectedLines}行 vs ${d.actualLines}行)`)
        .join('；')}`
    );
  }

  const p0Count = checks.filter((c) => !c.passed && c.severity === 'P0').length;
  const p1Count = checks.filter((c) => !c.passed && c.severity === 'P1').length;
  return {
    available: true,
    passed: p0Count === 0,
    p0Count,
    p1Count,
    matchedCount: matchedPairs.length,
    expectedCount: expTextNodes.length,
    actualCount: actTextNodes.length,
    checks,
  };
}

/**
 * 合成垂直堆叠三联对比图 side-by-side.png（顶部 expected.png / 中部 actual.png / 底部 diff.png，带 4px 橙色分隔线）。
 * 纯 pngjs 本地合成，零额外依赖。
 */
function composeSideBySidePng(expectedPngPath, actualPngPath, diffPngPath, outPath) {
  if (!expectedPngPath || !actualPngPath || !diffPngPath || !outPath) return null;
  if (!fs.existsSync(expectedPngPath) || !fs.existsSync(actualPngPath) || !fs.existsSync(diffPngPath)) return null;
  const { PNG } = loadPixelLibs();
  const expPng = PNG.sync.read(fs.readFileSync(expectedPngPath));
  const actPng = PNG.sync.read(fs.readFileSync(actualPngPath));
  const diffPng = PNG.sync.read(fs.readFileSync(diffPngPath));

  const sepH = 4;
  const width = Math.max(expPng.width, actPng.width, diffPng.width);
  const height = expPng.height + sepH + actPng.height + sepH + diffPng.height;
  const out = new PNG({ width, height });
  out.data.fill(255);

  const blit = (src, offsetY) => {
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        const si = (y * src.width + x) * 4;
        const di = ((offsetY + y) * width + x) * 4;
        out.data[di] = src.data[si];
        out.data[di + 1] = src.data[si + 1];
        out.data[di + 2] = src.data[si + 2];
        out.data[di + 3] = src.data[si + 3];
      }
    }
  };

  const drawSep = (offsetY) => {
    for (let y = 0; y < sepH; y++) {
      for (let x = 0; x < width; x++) {
        const di = ((offsetY + y) * width + x) * 4;
        out.data[di] = 255;
        out.data[di + 1] = 94;
        out.data[di + 2] = 31;
        out.data[di + 3] = 255;
      }
    }
  };

  blit(expPng, 0);
  drawSep(expPng.height);
  blit(actPng, expPng.height + sepH);
  drawSep(expPng.height + sepH + actPng.height);
  blit(diffPng, expPng.height + sepH + actPng.height + sepH);

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, PNG.sync.write(out));
  return { path: outPath, width, height };
}

/**
 * L3 Pixel Diff 计算并输出 diff.png + 去白底前景掩码 Diff + 3×3 分区热力网格（支持离线单元测试）
 */
function computePixelDiff(expectedPngPath, actualPngPath, diffOutPath, options = {}) {
  const { PNG, pixelmatch } = loadPixelLibs();
  const hasCommercialFallback = Boolean(options.hasCommercialFallback);
  const threshold =
    typeof options.maxDiffRatio === 'number'
      ? options.maxDiffRatio
      : hasCommercialFallback
        ? 0.22
        : 0.08;
  const foregroundThreshold =
    typeof options.maxFgDiffRatio === 'number'
      ? options.maxFgDiffRatio
      : hasCommercialFallback
        ? 0.30
        : 0.20;

  if (!expectedPngPath || !fs.existsSync(expectedPngPath)) {
    return { available: false, reason: '缺少基准截图 expected.png', passed: true, diffRatio: null, threshold, foregroundThreshold };
  }
  if (!actualPngPath || !fs.existsSync(actualPngPath)) {
    return { available: false, reason: '缺少实际截图 actual.png', passed: false, diffRatio: null, threshold, foregroundThreshold };
  }

  const expPng = PNG.sync.read(fs.readFileSync(expectedPngPath));
  const actPng = PNG.sync.read(fs.readFileSync(actualPngPath));
  const width = Math.max(expPng.width, actPng.width);
  const height = Math.max(expPng.height, actPng.height);
  const sizeMismatch = expPng.width !== actPng.width || expPng.height !== actPng.height;

  const normExp = normalizePngToCanvas(PNG, expPng, width, height);
  const normAct = normalizePngToCanvas(PNG, actPng, width, height);
  const diffPng = new PNG({ width, height });
  const maskPng = new PNG({ width, height });

  const diffPixels = pixelmatch(normExp.data, normAct.data, diffPng.data, width, height, {
    threshold: 0.12,
    includeAA: false,
  });
  pixelmatch(normExp.data, normAct.data, maskPng.data, width, height, {
    threshold: 0.12,
    includeAA: false,
    diffMask: true,
  });

  if (diffOutPath) {
    fs.mkdirSync(path.dirname(diffOutPath), { recursive: true });
    fs.writeFileSync(diffOutPath, PNG.sync.write(diffPng));
  }

  // 计算去白底前景掩码差异率（foregroundDiffRatio）与 3×3 分区热力网格（gridHeatmap）
  const isNearWhiteBg = (buf, idx) => {
    const a = buf[idx + 3];
    if (a < 10) return true;
    return buf[idx] >= 248 && buf[idx + 1] >= 248 && buf[idx + 2] >= 248;
  };

  const rowNames = ['top', 'middle', 'bottom'];
  const colNames = ['left', 'center', 'right'];
  const cellStats = {};
  for (const rn of rowNames) {
    for (const cn of colNames) {
      cellStats[`${rn}-${cn}`] = { fg: 0, diff: 0 };
    }
  }

  let foregroundPixels = 0;
  let foregroundDiffPixels = 0;
  for (let y = 0; y < height; y++) {
    const rIdx = Math.min(2, Math.floor((y * 3) / Math.max(1, height)));
    for (let x = 0; x < width; x++) {
      const cIdx = Math.min(2, Math.floor((x * 3) / Math.max(1, width)));
      const idx = (y * width + x) * 4;
      const expWhite = isNearWhiteBg(normExp.data, idx);
      const actWhite = isNearWhiteBg(normAct.data, idx);
      if (expWhite && actWhite) continue;

      foregroundPixels++;
      const cellKey = `${rowNames[rIdx]}-${colNames[cIdx]}`;
      cellStats[cellKey].fg++;
      if (maskPng.data[idx + 3] > 0) {
        foregroundDiffPixels++;
        cellStats[cellKey].diff++;
      }
    }
  }

  const gridHeatmap = {};
  let hotspotCell = null;
  let maxCellDiff = 0;
  for (const [k, st] of Object.entries(cellStats)) {
    const ratio = st.fg > 0 ? Number((st.diff / st.fg).toFixed(4)) : 0;
    gridHeatmap[k] = ratio;
    if (ratio > maxCellDiff) {
      maxCellDiff = ratio;
      hotspotCell = k;
    }
  }

  const totalPixels = width * height;
  const diffRatio = totalPixels > 0 ? Number((diffPixels / totalPixels).toFixed(4)) : 0;
  const foregroundDiffRatio = foregroundPixels > 0 ? Number((foregroundDiffPixels / foregroundPixels).toFixed(4)) : 0;
  // 排除极小图标噪点（前景像素 >= 1000 时启用前景掩码门禁，防止大片白底稀释掩盖局部错位）
  const foregroundExceeded = foregroundPixels >= 1000 && foregroundDiffRatio > foregroundThreshold;

  return {
    available: true,
    width,
    height,
    expectedSize: { width: expPng.width, height: expPng.height },
    actualSize: { width: actPng.width, height: actPng.height },
    sizeMismatch,
    totalPixels,
    diffPixels,
    diffRatio,
    diffPercent: `${(diffRatio * 100).toFixed(2)}%`,
    foregroundPixels,
    foregroundDiffPixels,
    foregroundDiffRatio,
    foregroundDiffPercent: `${(foregroundDiffRatio * 100).toFixed(2)}%`,
    foregroundThreshold,
    foregroundExceeded,
    gridHeatmap,
    hotspotCell,
    maxCellDiff,
    threshold,
    hasCommercialFallback,
    passed: diffRatio <= threshold && !foregroundExceeded,
    diffImage: diffOutPath || null,
  };
}

/**
 * 在复用的 Playwright Browser + Bare Vite Server 上执行单个状态的完整校验（L1/L2/Audit/L3/L4）。
 */
async function verifySingleStateWithSession(params) {
  const {
    browser,
    serverUrl,
    file,
    product,
    snapshot,
    state = 'rest',
    spec,
    stateSpec,
    packDir,
    resolvedOutDir,
    selector = null,
    maxDiffRatio = null,
    maxFgDiffRatio = null,
    verifyMotion = undefined,
  } = params;

  fs.mkdirSync(resolvedOutDir, { recursive: true });
  const viewport = spec.viewport || { width: 1440, height: 900, deviceScaleFactor: 1 };
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: viewport.deviceScaleFactor || 1,
    colorScheme: 'light',
  });

  try {
    const page = await context.newPage();
    page.setDefaultTimeout(15000);

    await page.goto(serverUrl, { waitUntil: 'networkidle' });
    await page
      .evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve()))
      .catch(() => {});
    await page.waitForTimeout(200);

    const resolvedRootSelector =
      (typeof selector === 'string' && selector.trim()) ||
      (stateSpec && (stateSpec.rootSelector || stateSpec.selector)) ||
      (spec && (spec.rootSelector || spec.selector)) ||
      null;

    // 若为交互展开态，复现触发动作（修复 alreadyOpen 误把常驻水平 <ul role="menu"> 当已展开浮层的 Bug，并泛化支持业务 Block）
    if (state.startsWith('open:')) {
      const triggerText = (stateSpec.trigger && stateSpec.trigger.text) || state.slice('open:'.length);
      const triggerRawText = (stateSpec.trigger && stateSpec.trigger.rawText) || triggerText;
      const triggerSelectorHint = (stateSpec.trigger && stateSpec.trigger.selectorHint) || null;
      const action = (stateSpec.trigger && stateSpec.trigger.action) || (snapshot === 'app-shell' ? 'hover' : 'click');

      // 仅将脱离文档流（fixed/absolute）或显式浮层组件判定为“已展开”，绝不误判常驻文档流水平 <ul role="menu">
      const alreadyOpen = await page.evaluate(
        ({ targetLabel, isAppShell }) => {
          const isVis = (el) => {
            if (!el || el.nodeType !== 1) return false;
            if (el.getAttribute('aria-hidden') === 'true') return false;
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) return false;
            const r = el.getBoundingClientRect();
            return r.width > 10 && r.height > 10;
          };
          const isFloatingOverlay = (el) => {
            const cs = getComputedStyle(el);
            if (cs.position === 'fixed' || cs.position === 'absolute') return true;
            if (
              el.hasAttribute('data-radix-popper-content-wrapper') ||
              el.querySelector('[data-slot="submenu-card"]') ||
              el.matches('.ant-dropdown:not(.ant-dropdown-hidden), .ant-popover:not(.ant-popover-hidden)')
            ) {
              return true;
            }
            return false;
          };
          const candidates = Array.from(
            document.querySelectorAll(
              '[data-slot="submenu-card"], [data-radix-popper-content-wrapper], .ant-dropdown:not(.ant-dropdown-hidden), .ant-popover:not(.ant-popover-hidden), [role="menu"], [role="listbox"]'
            )
          );
          const normTarget = String(targetLabel || '').trim().toLowerCase();
          for (const m of candidates) {
            if (!isVis(m) || !isFloatingOverlay(m)) continue;
            // 显式排除常驻水平导航 <ul role="menu">（未脱离文档流）
            if (m.tagName === 'UL' && m.getAttribute('role') === 'menu') {
              const cs = getComputedStyle(m);
              if (cs.position !== 'fixed' && cs.position !== 'absolute') continue;
            }
            const menuLabel = (m.getAttribute('aria-label') || '').trim().toLowerCase();
            if (isAppShell) {
              if (!menuLabel || menuLabel === normTarget) return true;
            } else {
              if (menuLabel && menuLabel === normTarget) return true;
            }
          }
          return false;
        },
        { targetLabel: triggerText, isAppShell: snapshot === 'app-shell' }
      );

      if (!alreadyOpen) {
        // 触发点击/悬停前标记已存在的可见浮层与已存在的 fixed/absolute 容器，便于触发后精确识别新弹出的 Portal/自定义浮层
        await page
          .evaluate(() => {
            document.querySelectorAll('[data-mdss-pre-overlay],[data-mdss-verify-trigger]').forEach((n) => {
              n.removeAttribute('data-mdss-pre-overlay');
              n.removeAttribute('data-mdss-verify-trigger');
            });
            const sels =
              '[role="menu"], [role="listbox"], .ant-dropdown, .ant-popover, [data-radix-popper-content-wrapper], .dropdown-menu, [data-state="open"]';
            const preSet = new Set(document.querySelectorAll(sels));
            for (const el of Array.from(document.querySelectorAll('body *'))) {
              const cs = getComputedStyle(el);
              if (cs.position === 'fixed' || cs.position === 'absolute') {
                preSet.add(el);
              }
            }
            for (const el of preSet) {
              const cs = getComputedStyle(el);
              const r = el.getBoundingClientRect();
              if (
                cs.display !== 'none' &&
                cs.visibility !== 'hidden' &&
                parseFloat(cs.opacity || '1') >= 0.05 &&
                r.width > 10 &&
                r.height > 10
              ) {
                el.setAttribute('data-mdss-pre-overlay', '1');
              }
            }
          })
          .catch(() => {});

        const pos = await page.evaluate(
          ({ lbl, rawLbl, selHint, isAppShell, customRootSel }) => {
            const normalizeBtnText = (txt) =>
              String(txt || '')
                .replace(/[▾▼⌄∨›»]+/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();
            const stripBadgeCount = (txt) => normalizeBtnText(txt).replace(/\s+\d+(?:\.\d+)?[kKmM+]?$/, '').trim();
            const normLbl = normalizeBtnText(lbl).toLowerCase();
            const normRaw = normalizeBtnText(rawLbl).toLowerCase();

            const matchText = (el) => {
              const raw = normalizeBtnText(el.textContent || '').toLowerCase();
              if (!raw) return false;
              if (raw === normLbl || raw === normRaw) return true;
              const stripped = stripBadgeCount(raw).toLowerCase();
              if (stripped && stripped === normLbl) return true;
              return false;
            };

            const isVis = (el) => {
              if (!el || el.nodeType !== 1) return false;
              const cs = getComputedStyle(el);
              if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) return false;
              const r = el.getBoundingClientRect();
              return r.width > 8 && r.height > 8;
            };

            let scope = null;
            if (isAppShell) {
              scope = document.querySelector('header, [role="banner"]');
            } else {
              if (customRootSel) {
                try {
                  scope = document.querySelector(customRootSel);
                } catch {
                  scope = null;
                }
              }
              scope = scope || document.querySelector('#root') || document.body;
            }
            if (!scope) return null;

            const queryList = isAppShell
              ? ['nav button, nav a']
              : [
                  ...(selHint ? [selHint] : []),
                  'button, [role="button"], [role="menuitem"], .ant-dropdown-trigger, .el-dropdown-link, a',
                ];

            let btn = null;
            for (const q of queryList) {
              try {
                const found = Array.from(scope.querySelectorAll(q)).find((el) => isVis(el) && matchText(el));
                if (found) {
                  btn = found;
                  break;
                }
              } catch {
                // ignore invalid selector hint
              }
            }
            if (!btn) return null;
            btn.setAttribute('data-mdss-verify-trigger', '1');
            const r = btn.getBoundingClientRect();
            return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
          },
          {
            lbl: triggerText,
            rawLbl: triggerRawText,
            selHint: triggerSelectorHint,
            isAppShell: snapshot === 'app-shell',
            customRootSel: resolvedRootSelector,
          }
        );
        if (pos) {
          if (action === 'click') {
            await page.mouse.click(pos.cx, pos.cy);
          } else {
            await page.mouse.move(pos.cx, pos.cy);
          }
          await page.waitForTimeout(240);
        }
      }
    }

    // 采集实际 DOM、ComputedStyle 与 6 维全量审计节点指标
    const actualMetrics = await page.evaluate(
      ({ snapId, stateName, customRootSelector, tabHoverText, extractSurfaceFnSrc, extractAuditFnSrc }) => {
        const extractLayers = new Function(`return (${extractSurfaceFnSrc});`)();
        const extractAudit = new Function(`return (${extractAuditFnSrc});`)();
        const isRenderableSvg = (svg) => {
          if (!svg) return false;
          // 拒绝未解析的外部 SVG Sprite <use href="/icons.svg#...">
          const uses = Array.from(svg.querySelectorAll('use'));
          for (const u of uses) {
            const href = (u.getAttribute('href') || u.getAttribute('xlink:href') || '').trim();
            if (href && !href.startsWith('#')) return false;
          }
          try {
            const bbox = svg.getBBox();
            return bbox.width > 0 && bbox.height > 0;
          } catch {
            const r = svg.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          }
        };

        let root = null;
        if (customRootSelector) {
          try {
            root = document.querySelector(customRootSelector);
          } catch {
            root = null;
          }
        }
        if (!root) {
          root =
            snapId === 'app-shell'
              ? document.querySelector('header, [role="banner"]')
              : snapId === 'footer'
                ? document.querySelector('footer, [role="contentinfo"]')
                : document.querySelector('[role="dialog"], main > *, #root > div > *');
        }
        if (!root) return { rootPresent: false };
        const r = root.getBoundingClientRect();
        const out = {
          rootPresent: r.width > 10 && r.height > 10,
          rootWidth: Math.round(r.width),
          rootHeight: Math.round(r.height),
          clipBox: { x: Math.max(0, Math.round(r.x)), y: Math.max(0, Math.round(r.y)), width: Math.round(r.width), height: Math.round(r.height) },
        };

        // 通用槽位排版与主图标尺寸采集器（适用于 app-shell 菜单项及任意 Component / Block）
        const extractSlotTypography = (containerEl) => {
          if (!containerEl) return null;
          const walker = document.createTreeWalker(containerEl, NodeFilter.SHOW_TEXT, null);
          const segs = [];
          const seenTxt = new Set();
          let tn;
          while ((tn = walker.nextNode())) {
            const pe = tn.parentElement;
            if (!pe || pe.closest('script, style, svg, noscript')) continue;
            const pcs = getComputedStyle(pe);
            if (pcs.display === 'none' || pcs.visibility === 'hidden' || parseFloat(pcs.opacity) < 0.05) continue;
            const s = (tn.nodeValue || '').replace(/\s+/g, ' ').trim();
            if (s && !seenTxt.has(s)) {
              seenTxt.add(s);
              segs.push({ text: s, el: pe });
            }
          }
          if (segs.length === 0) return null;
          const titleEl = segs[0].el;
          const descEl = segs.length > 1 ? segs[1].el : null;
          const titleRect = titleEl ? titleEl.getBoundingClientRect() : null;
          const visibleSvgs = Array.from(containerEl.querySelectorAll('svg')).filter((el) => {
            if (!isRenderableSvg(el)) return false;
            const sr = el.getBoundingClientRect();
            return sr.width > 0 && sr.height > 0;
          });
          // 优先挑选非尾随小箭头的主图标
          const leadingSvgEl =
            visibleSvgs.find((el) => {
              const sr = el.getBoundingClientRect();
              const maxDim = Math.max(sr.width, sr.height);
              const isTrailingArrow =
                titleRect &&
                titleRect.width > 0 &&
                sr.left >= titleRect.right - 4 &&
                maxDim <= 16;
              return !isTrailingArrow;
            }) || null;
          const svgRect = leadingSvgEl ? leadingSvgEl.getBoundingClientRect() : null;
          const iconSize =
            svgRect && svgRect.width > 0 && svgRect.height > 0
              ? Math.round(Math.max(svgRect.width, svgRect.height))
              : null;
          const tCs = getComputedStyle(titleEl);
          const dCs = descEl ? getComputedStyle(descEl) : null;
          const score = (segs.length > 1 ? 10 : 0) + (iconSize !== null ? 6 : 0);
          return {
            score,
            typography: {
              titleFontSize: tCs.fontSize,
              titleLineHeight: tCs.lineHeight,
              titleFontWeight: tCs.fontWeight,
              ...(dCs ? { descFontSize: dCs.fontSize, descLineHeight: dCs.lineHeight } : {}),
              ...(iconSize !== null ? { iconSize } : {}),
            },
          };
        };

        const getFirstVisibleTextFontSize = (el) => {
          if (!el) return null;
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
          let tn;
          while ((tn = walker.nextNode())) {
            const pe = tn.parentElement;
            if (!pe || pe.closest('script, style, svg, noscript')) continue;
            const pcs = getComputedStyle(pe);
            if (pcs.display === 'none' || pcs.visibility === 'hidden' || parseFloat(pcs.opacity) < 0.05) continue;
            if ((tn.nodeValue || '').trim()) return pcs.fontSize;
          }
          return getComputedStyle(el).fontSize;
        };

        if (snapId === 'app-shell') {
          out.headerHeight = `${Math.round(r.height)}px`;
          const innerContainer = root.querySelector(':scope > div');
          if (innerContainer) {
            out.containerWidth = `${Math.round(innerContainer.getBoundingClientRect().width)}px`;
          }
          const actionsWrap = root.querySelector('[data-slot="header-actions"]');
          const actionControls = actionsWrap
            ? Array.from(actionsWrap.querySelectorAll(':scope > a, :scope > button'))
            : [];
          out.headerActionCount = actionControls.length;
          const firstTextActionEl = actionControls.find((el) => (el.textContent || '').trim().length > 0);
          if (firstTextActionEl) {
            out.headerActionFontSize = getFirstVisibleTextFontSize(firstTextActionEl);
          }
          const navTrigger = root.querySelector('nav button[aria-haspopup="menu"]') || root.querySelector('nav button, nav a');
          out.navTriggerHasSvg = Boolean(navTrigger && isRenderableSvg(navTrigger.querySelector('svg')));
          if (navTrigger) {
            out.navTriggerFontSize = getFirstVisibleTextFontSize(navTrigger);
          }

          if (stateName.startsWith('open:')) {
            const menuEl = document.querySelector('[role="menu"]');
            const visible = Boolean(menuEl && menuEl.getAttribute('aria-hidden') !== 'true');
            out.panelVisible = visible;
            if (visible) {
              const cardEl = menuEl.querySelector('[data-slot="submenu-card"]') || menuEl;
              const cr = cardEl.getBoundingClientRect();
              const ccs = getComputedStyle(cardEl);
              out.panelWidth = Math.round(cr.width);
              out.panelHeight = Math.round(cr.height);
              out.panelBorderRadius = ccs.borderRadius;
              out.panelBoxShadow = ccs.boxShadow;
              const colsWrap = menuEl.querySelector('[data-slot="submenu-columns"]');
              const surfaceLayers = extractLayers(cardEl, colsWrap || cardEl);
              out.panelSurfaceLayers = surfaceLayers;
              out.panelSurfaceLayerCount = surfaceLayers.length;
              if (colsWrap && colsWrap.children.length > 0) {
                const colBoxes = Array.from(colsWrap.children)
                  .map((c) => c.getBoundingClientRect())
                  .filter((b) => b.width > 0 && b.height > 0);
                if (colBoxes.length > 0) {
                  const firstRowTop = Math.min(...colBoxes.map((b) => b.top));
                  out.panelColumnCount = colBoxes.filter((b) => Math.abs(b.top - firstRowTop) <= 24).length;
                } else {
                  out.panelColumnCount = 0;
                }
              } else {
                out.panelColumnCount = 1;
              }
              const menuItems = Array.from(menuEl.querySelectorAll('[role="menuitem"]'));
              out.panelItemCount = menuItems.length;
              out.panelIconCount = menuItems.filter((it) => isRenderableSvg(it.querySelector('svg'))).length;
              if (menuItems[0]) {
                menuItems[0].setAttribute('data-mdss-verify-item', '1');
              }

              // 实测代表性菜单项的标题/描述字号与主图标尺寸（用于 L2 itemTypography 校验）
              let bestTypo = null;
              let bestScore = -1;
              for (const itemEl of menuItems) {
                const extracted = extractSlotTypography(itemEl);
                if (!extracted) continue;
                if (extracted.score > bestScore) {
                  bestScore = extracted.score;
                  bestTypo = extracted.typography;
                  if (extracted.score >= 16) break;
                }
              }
              if (bestTypo) {
                out.itemTypography = bestTypo;
              }
              const auditRes = extractAudit(cardEl, { maxNodes: 260 });
              out.auditNodes = auditRes.auditNodes || [];
              out.siblingGroups = auditRes.siblingGroups || [];
              const unionBottom = Math.max(r.bottom, cr.bottom);
              out.clipBox = {
                x: 0,
                y: 0,
                width: window.innerWidth,
                height: Math.min(window.innerHeight, Math.round(unionBottom + 16)),
              };
            }
          } else {
            const restAudit = extractAudit(root, { maxNodes: 160 });
            out.auditNodes = restAudit.auditNodes || [];
            out.siblingGroups = restAudit.siblingGroups || [];
          }
        } else {
          if (stateName.startsWith('open:')) {
            const isVis = (el) => {
              if (!el || el.nodeType !== 1) return false;
              if (el.getAttribute('aria-hidden') === 'true') return false;
              const cs = getComputedStyle(el);
              if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) return false;
              const pr = el.getBoundingClientRect();
              return pr.width >= 60 && pr.height >= 28;
            };
            const trigEl = document.querySelector('[data-mdss-verify-trigger="1"]');
            const trigRect = trigEl ? trigEl.getBoundingClientRect() : r;
            const isFloating = (el, matchedSel = '') => {
              if (el.getAttribute('data-mdss-pre-overlay') === '1') return false;
              if (trigEl && (el === trigEl || el.contains(trigEl))) return false;
              const cs = getComputedStyle(el);
              const isOutOfFlow = cs.position === 'fixed' || cs.position === 'absolute';
              // 通用 [data-state="open"] 必须脱离文档流，防止将 Radix 触发器按钮自身误判为展开面板
              if (matchedSel === '[data-state="open"]') return isOutOfFlow;
              if (isOutOfFlow) return true;
              if (
                el.hasAttribute('data-radix-popper-content-wrapper') ||
                el.matches('.ant-dropdown:not(.ant-dropdown-hidden), .ant-popover:not(.ant-popover-hidden)')
              ) {
                return true;
              }
              return false;
            };
            const panelSels = [
              '[data-radix-popper-content-wrapper]',
              '.ant-dropdown:not(.ant-dropdown-hidden)',
              '.ant-popover:not(.ant-popover-hidden)',
              '[role="menu"]',
              '[role="listbox"]',
              '.dropdown-menu',
              '[data-state="open"]',
            ];
            let panelEl = null;
            for (const s of panelSels) {
              const found = Array.from(document.querySelectorAll(s)).filter((el) => {
                if (!isVis(el) || !isFloating(el, s)) return false;
                if (el === root || el.contains(root)) return false;
                const pr = el.getBoundingClientRect();
                if (pr.width >= window.innerWidth * 0.9 && pr.height >= window.innerHeight * 0.7) return false;
                return true;
              });
              if (found.length > 0) {
                found.sort((a, b) => {
                  const ar = a.getBoundingClientRect();
                  const br = b.getBoundingClientRect();
                  const da = Math.hypot(ar.left - trigRect.left, ar.top - trigRect.bottom);
                  const db = Math.hypot(br.left - trigRect.left, br.top - trigRect.bottom);
                  return da - db;
                });
                panelEl = found[0];
                break;
              }
            }
            // 兜底：兼容纯 React + Tailwind 无 ARIA/无固定类名的自定义 fixed/absolute 近邻浮层
            if (!panelEl) {
              const dynamicOverlays = Array.from(document.querySelectorAll('body *')).filter((el) => {
                if (el.getAttribute('data-mdss-pre-overlay') === '1') return false;
                if (el === root || el.contains(root)) return false;
                if (trigEl && (el === trigEl || el.contains(trigEl))) return false;
                if (!isVis(el)) return false;
                const cs = getComputedStyle(el);
                if (cs.position !== 'fixed' && cs.position !== 'absolute') return false;
                const pr = el.getBoundingClientRect();
                if (pr.width >= window.innerWidth * 0.85 || pr.height >= window.innerHeight * 0.7) return false;
                const dist = Math.hypot(pr.left - trigRect.left, pr.top - trigRect.bottom);
                return dist <= 380 && (el.textContent || '').trim().length >= 2;
              });
              if (dynamicOverlays.length > 0) {
                const set = new Set(dynamicOverlays);
                const roots = dynamicOverlays.filter((n) => !set.has(n.parentElement));
                panelEl = roots[0] || dynamicOverlays[0];
              }
            }
            const isItemVis = (el) => {
              if (!el || el.nodeType !== 1) return false;
              if (el.getAttribute('aria-hidden') === 'true') return false;
              const cs = getComputedStyle(el);
              if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) return false;
              const pr = el.getBoundingClientRect();
              return pr.width >= 16 && pr.height >= 14;
            };
            out.panelVisible = Boolean(panelEl);
            if (panelEl) {
              panelEl.setAttribute('data-mdss-biz-verify-panel', '1');
              const pr = panelEl.getBoundingClientRect();
              const itemEls = Array.from(
                panelEl.querySelectorAll('[role="menuitem"], [role="option"], .ant-dropdown-menu-item, li, button, a')
              ).filter((it) => {
                if (!isItemVis(it)) return false;
                if (it.tagName === 'LI' && it.querySelector('a, button, [role="menuitem"]')) {
                  const inner = it.querySelector('a, button, [role="menuitem"]');
                  if (inner && (inner.textContent || '').trim() === (it.textContent || '').trim()) return false;
                }
                return (it.textContent || '').trim().length > 0;
              });
              out.panelItemCount = itemEls.length;
              if (itemEls[0]) itemEls[0].setAttribute('data-mdss-verify-item', '1');
              const panelAudit = extractAudit(panelEl, { maxNodes: 160 });
              out.auditNodes = panelAudit.auditNodes || [];
              out.siblingGroups = panelAudit.siblingGroups || [];
              const minX = Math.max(0, Math.floor(Math.min(r.left, pr.left)));
              const minY = Math.max(0, Math.floor(Math.min(r.top, pr.top)));
              const maxX = Math.ceil(Math.max(r.right, pr.right));
              const maxY = Math.ceil(Math.max(r.bottom, pr.bottom));
              out.clipBox = {
                x: minX,
                y: minY,
                width: Math.max(10, maxX - minX),
                height: Math.max(10, maxY - minY),
              };
            } else {
              const genericAudit = extractAudit(root, { maxNodes: 240 });
              out.auditNodes = genericAudit.auditNodes || [];
              out.siblingGroups = genericAudit.siblingGroups || [];
            }
          } else {
            const genericAudit = extractAudit(root, { maxNodes: 240 });
            out.auditNodes = genericAudit.auditNodes || [];
            out.siblingGroups = genericAudit.siblingGroups || [];

            // 统计业务 Block 矢量图标与图标字体覆盖（兼容 gitee-icon / iconfont 等图标字体不误报）
            const visibleSvgs = Array.from(root.querySelectorAll('svg')).filter(isRenderableSvg);
            out.blockSvgCount = visibleSvgs.length;
            const iconFontRe = /(?:icon|iconfont|gitee-icon|anticon|fontawesome|material-icons|remixicon|bootstrap-icons|fa-)/i;
            out.hasIconFont = Array.from(root.querySelectorAll('i, span, em')).some((el) => {
              const cls = typeof el.className === 'string' ? el.className : '';
              const ff = getComputedStyle(el).fontFamily || '';
              return iconFontRe.test(cls) || iconFontRe.test(ff);
            });

            // 若规范含二级 Tab Hover 基线，标记待测非激活态 Tab
            if (tabHoverText !== null) {
              const tabCandidates = Array.from(
                root.querySelectorAll('[role="tab"], .ant-tabs-tab, [data-slot="tabs-trigger"], ul[role="menu"] > li > a, ul[role="menu"] > li > button, ul[role="menu"] > li, nav a')
              ).filter((el) => {
                if (el.tagName === 'LI' && el.querySelector(':scope > a, :scope > button')) return false;
                const cs = getComputedStyle(el);
                if (cs.display === 'none' || cs.visibility === 'hidden') return false;
                const tr = el.getBoundingClientRect();
                return tr.width >= 20 && tr.height >= 18;
              });
              const targetTab =
                tabCandidates.find((t) => tabHoverText && (t.textContent || '').replace(/\s+/g, ' ').trim() === tabHoverText) ||
                tabCandidates.find(
                  (t) =>
                    t.getAttribute('aria-selected') !== 'true' &&
                    t.getAttribute('aria-current') !== 'page' &&
                    !/(?:^|\s|-)active(?:\s|$|-)|selected/i.test(String(t.className || ''))
                ) ||
                null;
              if (targetTab) {
                targetTab.setAttribute('data-mdss-verify-tab', '1');
                out.hasVerifyTabTarget = true;
              }
            }
          }

          // 非 app-shell 通用 Component / Block：自动提取代表性槽位排版与主图标尺寸
          const slotCandidates = Array.from(
            root.querySelectorAll('[data-slot="item"], [role="listitem"], article, li, a')
          ).slice(0, 24);
          let bestGeneric = null;
          let bestGenericScore = -1;
          for (const cand of slotCandidates) {
            const extracted = extractSlotTypography(cand);
            if (extracted && extracted.score > bestGenericScore) {
              bestGenericScore = extracted.score;
              bestGeneric = extracted.typography;
              if (extracted.score >= 16) break;
            }
          }
          if (!bestGeneric) {
            const rootExtracted = extractSlotTypography(root);
            if (rootExtracted) bestGeneric = rootExtracted.typography;
          }
          if (bestGeneric) {
            out.typography = bestGeneric;
          }
        }
        return out;
      },
      {
        snapId: snapshot,
        stateName: state,
        customRootSelector: resolvedRootSelector,
        tabHoverText:
          state === 'rest' &&
          stateSpec &&
          stateSpec.interactionDiffs &&
          stateSpec.interactionDiffs.tabHover
            ? stateSpec.interactionDiffs.tabHover.tabText || ''
            : null,
        extractSurfaceFnSrc: extractSurfaceLayerStack.toString(),
        extractAuditFnSrc: extractFullAuditNodesInDom.toString(),
      }
    );

    // 先截取纯净的 actual.png（在悬停菜单项之前，避免悬停态污染 open:<trigger> 整图）
    const actualPngPath = path.join(resolvedOutDir, 'actual.png');
    const clip = actualMetrics.clipBox || stateSpec.boundingBox || { x: 0, y: 0, width: viewport.width, height: 200 };
    await page.screenshot({
      path: actualPngPath,
      clip: {
        x: Math.max(0, Math.floor(clip.x)),
        y: Math.max(0, Math.floor(clip.y)),
        width: Math.min(viewport.width, Math.max(1, Math.ceil(clip.width))),
        height: Math.min(viewport.height, Math.max(1, Math.ceil(clip.height))),
      },
    });

    // 若为展开态且存在菜单项，使用真实指针 page.mouse.move 实测菜单项子树 Hover 背景色 ΔE 与局部圆角，并落盘 item-rest.png / item-hover.png
    let itemRestPngPath = null;
    let itemHoverPngPath = null;
    if (state.startsWith('open:') && actualMetrics.panelVisible) {
      itemRestPngPath = path.join(resolvedOutDir, 'item-rest.png');
      itemHoverPngPath = path.join(resolvedOutDir, 'item-hover.png');
      const realHover = await measureRealHoverDiff(page, '[data-mdss-verify-item="1"]', {
        waitMs: 260,
        screenshotRestPath: itemRestPngPath,
        screenshotHoverPath: itemHoverPngPath,
      }).catch(() => null);
      if (realHover) {
        actualMetrics.itemHoverCheck = {
          changedNodeRole: realHover.changedNodeRole,
          restBackgroundColor: realHover.restBackgroundColor,
          backgroundColor: realHover.backgroundColor,
          backgroundColorHex: realHover.backgroundColorHex,
          borderRadius: realHover.borderRadius,
          deltaE: realHover.deltaE,
          titleColorChanged: realHover.titleColorChanged,
        };
      }
    }

    // 若为 rest 态且存在业务 Block 二级 Tab Hover 基线，执行真实指针 Hover 实测并落盘 tab-rest.png / tab-hover.png
    let tabRestPngPath = null;
    let tabHoverPngPath = null;
    if (
      state === 'rest' &&
      actualMetrics.hasVerifyTabTarget &&
      stateSpec &&
      stateSpec.interactionDiffs &&
      stateSpec.interactionDiffs.tabHover
    ) {
      tabRestPngPath = path.join(resolvedOutDir, 'tab-rest.png');
      tabHoverPngPath = path.join(resolvedOutDir, 'tab-hover.png');
      const realTabHover = await measureRealHoverDiff(page, '[data-mdss-verify-tab="1"]', {
        waitMs: 240,
        screenshotRestPath: tabRestPngPath,
        screenshotHoverPath: tabHoverPngPath,
      }).catch(() => null);
      if (realTabHover) {
        actualMetrics.tabHoverCheck = {
          changedNodeRole: realTabHover.changedNodeRole,
          restBackgroundColor: realTabHover.restBackgroundColor,
          backgroundColor: realTabHover.backgroundColor,
          backgroundColorHex: realTabHover.backgroundColorHex,
          borderRadius: realTabHover.borderRadius,
          deltaE: realTabHover.deltaE,
        };
      }
    }

    // L4 动效门禁：在不禁用动画的通道下，当显式传入 --verify-motion 或（存在 transitions 且为 open 态且未禁用）时运行
    let motionMetrics = null;
    const shouldRunL4 =
      verifyMotion === true ||
      (verifyMotion !== false && snapshot === 'app-shell' && state.startsWith('open:') && Boolean(spec.transitions));
    if (shouldRunL4) {
      motionMetrics = await probeLocalMotionInPage(page, spec).catch(() => null);
    }

    // 拷贝 expected.png 并计算 L3 Pixel Diff
    const srcExpectedPath = stateSpec.screenshot ? path.join(packDir, stateSpec.screenshot) : null;
    const expectedPngPath = path.join(resolvedOutDir, 'expected.png');
    if (srcExpectedPath && fs.existsSync(srcExpectedPath)) {
      fs.copyFileSync(srcExpectedPath, expectedPngPath);
    }
    const diffPngPath = path.join(resolvedOutDir, 'diff.png');
    const sideBySidePngPath = path.join(resolvedOutDir, 'side-by-side.png');

    const hasCommercialFallback = Boolean(spec.fontAudit && spec.fontAudit.hasCommercialFallback);
    const l1 = evaluateL1DomStructure(spec, actualMetrics, state);
    const l2 = evaluateL2ComputedStyles(spec, actualMetrics, state);
    const audit = evaluateFullNodeAudit(
      stateSpec.auditNodes || [],
      actualMetrics.auditNodes || [],
      stateSpec.siblingGroups || [],
      actualMetrics.siblingGroups || []
    );
    const l3 = computePixelDiff(
      fs.existsSync(expectedPngPath) ? expectedPngPath : null,
      actualPngPath,
      diffPngPath,
      { hasCommercialFallback, maxDiffRatio, maxFgDiffRatio }
    );
    const l4 = evaluateL4Motion(spec, motionMetrics, { required: shouldRunL4 });

    let sideBySideRes = null;
    if (fs.existsSync(expectedPngPath) && fs.existsSync(actualPngPath) && fs.existsSync(diffPngPath)) {
      sideBySideRes = composeSideBySidePng(expectedPngPath, actualPngPath, diffPngPath, sideBySidePngPath);
    }

    const passed = l1.passed && l2.passed && audit.passed && l3.passed && l4.passed;
    const verdict = !l1.passed || !l2.passed || !audit.passed || !l4.passed ? 'BLOCKED' : l3.passed ? 'PASS' : 'WARN';

    const report = {
      product,
      snapshot,
      state,
      file: path.relative(process.cwd(), path.resolve(process.cwd(), file)),
      verdict,
      passed,
      hasCommercialFallback,
      layers: { l1, l2, audit, l3, l4 },
      artifacts: {
        outDir: resolvedOutDir,
        actualPng: actualPngPath,
        expectedPng: fs.existsSync(expectedPngPath) ? expectedPngPath : null,
        diffPng: fs.existsSync(diffPngPath) ? diffPngPath : null,
        sideBySidePng: sideBySideRes ? sideBySideRes.path : null,
        itemRestPng: itemRestPngPath && fs.existsSync(itemRestPngPath) ? itemRestPngPath : null,
        itemHoverPng: itemHoverPngPath && fs.existsSync(itemHoverPngPath) ? itemHoverPngPath : null,
        ...(tabRestPngPath && fs.existsSync(tabRestPngPath) ? { tabRestPng: tabRestPngPath } : {}),
        ...(tabHoverPngPath && fs.existsSync(tabHoverPngPath) ? { tabHoverPng: tabHoverPngPath } : {}),
      },
    };

    fs.writeFileSync(path.join(resolvedOutDir, 'report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
    return report;
  } finally {
    await context.close().catch(() => {});
  }
}

/**
 * 端到端单状态渲染校验主函数（100% 向后兼容）。
 */
async function verifyRender(options = {}) {
  const {
    file,
    product,
    snapshot,
    state = 'rest',
    exportName = null,
    props = null,
    outDir = null,
    selector = null,
    maxDiffRatio = null,
    maxFgDiffRatio = null,
    verifyMotion = undefined,
    productsDir = PRODUCTS_DIR,
    sharedBrowser = null,
  } = options;

  if (!file || !product || !snapshot) {
    throw new Error('缺少必要参数：需要 <目标TSX> --product <id> --snapshot <snapshot-id>');
  }

  const packDir = path.join(productsDir, product);
  const specPath = path.join(packDir, 'source', 'snapshots', snapshot, 'spec.json');
  if (!fs.existsSync(specPath)) {
    throw new Error(`找不到快照规格文件: ${specPath}`);
  }
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  const stateSpec = (spec.states && spec.states[state]) || null;
  if (!stateSpec) {
    const available = Object.keys(spec.states || {}).join(', ');
    throw new Error(`快照 "${snapshot}" 不包含状态 "${state}"（可用状态: ${available || '无'}）`);
  }

  const stateSlug = state.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase();
  const resolvedOutDir = outDir
    ? path.resolve(process.cwd(), outDir)
    : path.join(packDir, 'source', 'snapshots', snapshot, 'verify-output', stateSlug);

  let browser = sharedBrowser;
  let ownBrowser = false;
  let server = null;
  try {
    if (!browser) {
      const pw = loadPlaywrightCore();
      const executablePath = findChromeExecutable();
      if (!pw || !executablePath) {
        throw new Error('未检测到 playwright-core 或本机 Chrome，无法执行渲染态校验');
      }
      browser = await pw.chromium.launch({
        headless: true,
        executablePath,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
      });
      ownBrowser = true;
    }

    server = await startBarePreviewServer({ file, product, exportName, props, stack: 'react-tailwind', productsDir });
    const report = await verifySingleStateWithSession({
      browser,
      serverUrl: server.url,
      file,
      product,
      snapshot,
      state,
      spec,
      stateSpec,
      packDir,
      resolvedOutDir,
      selector,
      maxDiffRatio,
      maxFgDiffRatio,
      verifyMotion,
    });
    const l1P0 = report.layers && report.layers.l1 ? report.layers.l1.p0Count : 0;
    const l2P0 = report.layers && report.layers.l2 ? report.layers.l2.p0Count : 0;
    const auditP0 = report.layers && report.layers.audit ? report.layers.audit.p0Count : 0;
    const requiredStates = Object.keys(spec.states || {});
    const receiptRes = writeVerifyReceipt({
      packDir,
      product,
      snapshot,
      targetFile: file,
      exportName,
      verdict: report.verdict,
      passed: report.passed,
      l1P0,
      l2P0,
      auditP0,
      verifiedStates: report.passed ? [state] : [],
      requiredStates,
      l3ForegroundDiffPercent:
        report.layers && report.layers.l3 && report.layers.l3.available
          ? report.layers.l3.foregroundDiffPercent || '-'
          : '-',
      sideBySidePng: report.artifacts ? report.artifacts.sideBySidePng : null,
      repoRoot: REPO_ROOT,
    });
    if (receiptRes.written) {
      report.receipt = {
        path: receiptRes.receiptsPath,
        passed: receiptRes.passed,
        verifiedAt: receiptRes.entry.verifiedAt,
        fileHash: receiptRes.entry.fileHash,
        brandLogoHash: receiptRes.entry.brandLogoHash,
        verifiedStates: receiptRes.entry.verifiedStates || [],
        missingStates: receiptRes.missingStates || [],
      };
    }
    return report;
  } finally {
    if (ownBrowser && browser) await browser.close().catch(() => {});
    if (server) await server.close().catch(() => {});
  }
}

/**
 * 构建多状态汇总报告结构（纯函数，支持单元测试）。
 */
function buildAllStatesSummary({ product, snapshot, file, baseOutDir, reports, elapsedMs = 0 }) {
  const list = Array.isArray(reports) ? reports : [];
  const hasBlocked = list.some((r) => r.verdict === 'BLOCKED');
  const hasWarn = list.some((r) => r.verdict === 'WARN');
  const verdict = hasBlocked ? 'BLOCKED' : hasWarn ? 'WARN' : 'PASS';
  const passedCount = list.filter((r) => r.verdict === 'PASS').length;
  const warnCount = list.filter((r) => r.verdict === 'WARN').length;
  const blockedCount = list.filter((r) => r.verdict === 'BLOCKED').length;

  return {
    mode: 'all-states',
    product,
    snapshot,
    file: file ? path.relative(process.cwd(), path.resolve(process.cwd(), file)) : null,
    verdict,
    passed: !hasBlocked && !hasWarn,
    totalStates: list.length,
    passedCount,
    warnCount,
    blockedCount,
    elapsedMs: Math.round(elapsedMs),
    outDir: baseOutDir,
    states: list.map((r) => ({
      state: r.state,
      verdict: r.verdict,
      passed: r.passed,
      l1P0: r.layers && r.layers.l1 ? r.layers.l1.p0Count : 0,
      l2P0: r.layers && r.layers.l2 ? r.layers.l2.p0Count : 0,
      auditP0: r.layers && r.layers.audit ? r.layers.audit.p0Count : 0,
      l3DiffPercent: r.layers && r.layers.l3 && r.layers.l3.available ? r.layers.l3.diffPercent : 'SKIP',
      l3ForegroundDiffPercent:
        r.layers && r.layers.l3 && r.layers.l3.available ? r.layers.l3.foregroundDiffPercent || '-' : '-',
      l4Verdict:
        r.layers && r.layers.l4 && r.layers.l4.available ? (r.layers.l4.passed ? 'PASS' : 'FAIL') : 'SKIP',
      sideBySidePng: r.artifacts ? r.artifacts.sideBySidePng : null,
      reportPath: r.artifacts ? path.join(r.artifacts.outDir, 'report.json') : null,
    })),
    reports: list,
  };
}

/**
 * 批量全状态复用模式（--all-states）：
 * 仅启动 1 次 Vite 服务 + 1 次 Playwright 浏览器实例，依次执行 spec.json 全部状态校验并落盘 summary.json。
 */
async function verifyRenderAllStates(options = {}) {
  const {
    file,
    product,
    snapshot,
    states = null,
    exportName = null,
    props = null,
    outDir = null,
    selector = null,
    maxDiffRatio = null,
    maxFgDiffRatio = null,
    verifyMotion = undefined,
    productsDir = PRODUCTS_DIR,
    sharedBrowser = null,
  } = options;

  if (!file || !product || !snapshot) {
    throw new Error('缺少必要参数：需要 <目标TSX> --product <id> --snapshot <snapshot-id>');
  }

  const packDir = path.join(productsDir, product);
  const specPath = path.join(packDir, 'source', 'snapshots', snapshot, 'spec.json');
  if (!fs.existsSync(specPath)) {
    throw new Error(`找不到快照规格文件: ${specPath}`);
  }
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  const allStateKeys = Object.keys(spec.states || {});
  if (allStateKeys.length === 0) {
    throw new Error(`快照 "${snapshot}" 未包含任何可校验状态`);
  }

  let targetStates = allStateKeys;
  if (Array.isArray(states) && states.length > 0) {
    const unknownStates = states.filter((k) => !(spec.states && spec.states[k]));
    if (unknownStates.length > 0) {
      throw new Error(
        `快照 "${snapshot}" 不包含指定状态: ${unknownStates.join(', ')}（可用状态: ${allStateKeys.join(', ')}）`
      );
    }
    targetStates = states.slice();
  }

  const baseOutDir = outDir
    ? path.resolve(process.cwd(), outDir)
    : path.join(packDir, 'source', 'snapshots', snapshot, 'verify-output');
  fs.mkdirSync(baseOutDir, { recursive: true });

  const startMs = Date.now();
  let browser = sharedBrowser;
  let ownBrowser = false;
  let server = null;

  // 在批量模式下，L4 动效探针仅需对首个 open:* 状态（或显式 --verify-motion 时的首个目标态）执行 1 次，避免重复冗余探测
  const firstOpenState = targetStates.find((s) => s.startsWith('open:')) || targetStates[0];

  const reports = [];
  try {
    if (!browser) {
      const pw = loadPlaywrightCore();
      const executablePath = findChromeExecutable();
      if (!pw || !executablePath) {
        throw new Error('未检测到 playwright-core 或本机 Chrome，无法执行渲染态校验');
      }
      browser = await pw.chromium.launch({
        headless: true,
        executablePath,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
      });
      ownBrowser = true;
    }

    server = await startBarePreviewServer({ file, product, exportName, props, stack: 'react-tailwind', productsDir });
    for (const stateKey of targetStates) {
      const stateSpec = spec.states[stateKey];
      const stateSlug = stateKey.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase();
      const stateOutDir = path.join(baseOutDir, stateSlug);
      const stateVerifyMotion =
        verifyMotion === false
          ? false
          : verifyMotion === true
            ? stateKey === firstOpenState
            : stateKey === firstOpenState
              ? undefined
              : false;
      const rep = await verifySingleStateWithSession({
        browser,
        serverUrl: server.url,
        file,
        product,
        snapshot,
        state: stateKey,
        spec,
        stateSpec,
        packDir,
        resolvedOutDir: stateOutDir,
        selector,
        maxDiffRatio,
        maxFgDiffRatio,
        verifyMotion: stateVerifyMotion,
      });
      reports.push(rep);
    }
  } finally {
    if (ownBrowser && browser) await browser.close().catch(() => {});
    if (server) await server.close().catch(() => {});
  }

  const summary = buildAllStatesSummary({
    product,
    snapshot,
    file,
    baseOutDir,
    reports,
    elapsedMs: Date.now() - startMs,
  });
  const totalL1P0 = summary.states.reduce((s, r) => s + Number(r.l1P0 || 0), 0);
  const totalL2P0 = summary.states.reduce((s, r) => s + Number(r.l2P0 || 0), 0);
  const totalAuditP0 = summary.states.reduce((s, r) => s + Number(r.auditP0 || 0), 0);
  let worstFgDiff = '-';
  let worstFgNum = -1;
  for (const row of summary.states) {
    const rawFg = row.l3ForegroundDiffPercent;
    if (rawFg && rawFg !== '-') {
      const n = parseFloat(String(rawFg).replace('%', ''));
      if (!Number.isNaN(n) && n > worstFgNum) {
        worstFgNum = n;
        worstFgDiff = String(rawFg);
      }
    }
  }
  const primarySideBySide =
    (summary.states.find((r) => r.state === 'rest' && r.sideBySidePng) ||
      summary.states.find((r) => r.sideBySidePng) ||
      {}).sideBySidePng || null;
  const receiptRes = writeVerifyReceipt({
    packDir,
    product,
    snapshot,
    targetFile: file,
    exportName,
    verdict: summary.verdict,
    passed: summary.passed,
    l1P0: totalL1P0,
    l2P0: totalL2P0,
    auditP0: totalAuditP0,
    verifiedStates: summary.states.filter((r) => r.passed).map((r) => r.state),
    requiredStates: allStateKeys,
    l3ForegroundDiffPercent: worstFgDiff,
    sideBySidePng: primarySideBySide,
    repoRoot: REPO_ROOT,
  });
  if (receiptRes.written) {
    summary.receipt = {
      path: receiptRes.receiptsPath,
      passed: receiptRes.passed,
      verifiedAt: receiptRes.entry.verifiedAt,
      fileHash: receiptRes.entry.fileHash,
      brandLogoHash: receiptRes.entry.brandLogoHash,
      verifiedStates: receiptRes.entry.verifiedStates || [],
      missingStates: receiptRes.missingStates || [],
    };
  }
  fs.writeFileSync(path.join(baseOutDir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
  return summary;
}

/**
 * 多 Snapshot 批量清单模式（--batch <manifest.json>）：
 * 共享同一个 Playwright 浏览器实例连续验证清单内所有条目并输出总汇总报告。
 */
async function verifyRenderBatch(options = {}) {
  const {
    batchFile,
    product: defaultProduct = null,
    outDir = null,
    selector = null,
    props = null,
    maxDiffRatio = null,
    maxFgDiffRatio = null,
    verifyMotion = undefined,
    productsDir = PRODUCTS_DIR,
  } = options;

  if (!batchFile) {
    throw new Error('缺少清单文件路径：需要 --batch <manifest.json>');
  }
  const absBatchPath = path.resolve(process.cwd(), batchFile);
  if (!fs.existsSync(absBatchPath)) {
    throw new Error(`找不到批量清单文件: ${absBatchPath}`);
  }
  const raw = JSON.parse(fs.readFileSync(absBatchPath, 'utf8'));
  const items = Array.isArray(raw) ? raw : Array.isArray(raw.items) ? raw.items : [];
  if (items.length === 0) {
    throw new Error('批量清单为空，至少需要 1 个校验条目');
  }

  const resolvedDefaultProduct = defaultProduct || (!Array.isArray(raw) && raw.product) || null;
  const batchBaseOutDir = outDir
    ? path.resolve(process.cwd(), outDir)
    : !Array.isArray(raw) && raw.outDir
      ? path.resolve(path.dirname(absBatchPath), raw.outDir)
      : null;
  if (batchBaseOutDir) fs.mkdirSync(batchBaseOutDir, { recursive: true });

  const pw = loadPlaywrightCore();
  const executablePath = findChromeExecutable();
  if (!pw || !executablePath) {
    throw new Error('未检测到 playwright-core 或本机 Chrome，无法执行批量渲染态校验');
  }

  const startMs = Date.now();
  const browser = await pw.chromium.launch({
    headless: true,
    executablePath,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });

  const results = [];
  try {
    for (const item of items) {
      const itemProduct = item.product || resolvedDefaultProduct;
      if (!item.file || !item.snapshot || !itemProduct) {
        throw new Error(`批量清单条目缺少 file / snapshot / product: ${JSON.stringify(item)}`);
      }
      let itemFile = path.isAbsolute(item.file) ? item.file : path.resolve(path.dirname(absBatchPath), item.file);
      if (!fs.existsSync(itemFile) && !path.isAbsolute(item.file)) {
        const cwdCandidate = path.resolve(process.cwd(), item.file);
        if (fs.existsSync(cwdCandidate)) itemFile = cwdCandidate;
      }
      const itemOutDir = item.outDir
        ? path.resolve(path.dirname(absBatchPath), item.outDir)
        : batchBaseOutDir
          ? path.join(batchBaseOutDir, slugifySimple(item.snapshot))
          : null;
      const summary = await verifyRenderAllStates({
        file: itemFile,
        product: itemProduct,
        snapshot: item.snapshot,
        states: Array.isArray(item.states) ? item.states : null,
        exportName: item.exportName || null,
        props: item.props !== undefined ? item.props : props,
        selector: item.selector !== undefined ? item.selector : selector,
        outDir: itemOutDir,
        maxDiffRatio: item.maxDiffRatio !== undefined ? item.maxDiffRatio : maxDiffRatio,
        maxFgDiffRatio: item.maxFgDiffRatio !== undefined ? item.maxFgDiffRatio : maxFgDiffRatio,
        verifyMotion: item.verifyMotion !== undefined ? item.verifyMotion : verifyMotion,
        productsDir,
        sharedBrowser: browser,
      });
      results.push(summary);
    }
  } finally {
    await browser.close().catch(() => {});
  }

  const hasBlocked = results.some((r) => r.verdict === 'BLOCKED');
  const hasWarn = results.some((r) => r.verdict === 'WARN');
  const verdict = hasBlocked ? 'BLOCKED' : hasWarn ? 'WARN' : 'PASS';
  const batchSummary = {
    mode: 'batch',
    manifest: path.relative(process.cwd(), absBatchPath),
    verdict,
    passed: !hasBlocked && !hasWarn,
    totalSnapshots: results.length,
    totalStates: results.reduce((s, r) => s + r.totalStates, 0),
    passedSnapshots: results.filter((r) => r.verdict === 'PASS').length,
    warnSnapshots: results.filter((r) => r.verdict === 'WARN').length,
    blockedSnapshots: results.filter((r) => r.verdict === 'BLOCKED').length,
    elapsedMs: Math.round(Date.now() - startMs),
    outDir: batchBaseOutDir,
    results,
  };

  if (batchBaseOutDir) {
    fs.writeFileSync(path.join(batchBaseOutDir, 'batch-summary.json'), JSON.stringify(batchSummary, null, 2) + '\n', 'utf8');
  }
  return batchSummary;
}

function slugifySimple(str) {
  return String(str || 'snapshot')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase() || 'snapshot';
}

function parseCliArgs(argv) {
  const opts = {
    file: null,
    product: null,
    snapshot: null,
    state: 'rest',
    allStates: false,
    batchFile: null,
    exportName: null,
    props: null,
    outDir: null,
    selector: null,
    maxDiffRatio: null,
    maxFgDiffRatio: null,
    verifyMotion: undefined,
    json: false,
    help: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--product' || a === '-p') opts.product = argv[++i];
    else if (a === '--snapshot' || a === '-s') opts.snapshot = argv[++i];
    else if (a === '--state') opts.state = argv[++i];
    else if (a === '--all-states') opts.allStates = true;
    else if (a === '--batch') opts.batchFile = argv[++i];
    else if (a === '--export') opts.exportName = argv[++i];
    else if (a === '--props') opts.props = argv[++i];
    else if (a.startsWith('--props=')) opts.props = a.slice('--props='.length);
    else if (a === '--out' || a === '-o') opts.outDir = argv[++i];
    else if (a === '--selector') opts.selector = argv[++i];
    else if (a === '--max-diff') opts.maxDiffRatio = parseFloat(argv[++i]);
    else if (a === '--max-fg-diff') opts.maxFgDiffRatio = parseFloat(argv[++i]);
    else if (a === '--verify-motion') opts.verifyMotion = true;
    else if (a === '--no-motion') opts.verifyMotion = false;
    else if (a === '--json') opts.json = true;
    else if (!a.startsWith('-') && !opts.file) opts.file = a;
  }
  return opts;
}

function printAllStatesTable(summary) {
  const icon = summary.verdict === 'PASS' ? '✅' : summary.verdict === 'WARN' ? '⚠️' : '❌';
  console.log(
    `\n🔬 MDSS 批量全状态渲染校验 | 产品: ${summary.product} | 快照: ${summary.snapshot} | 共 ${summary.totalStates} 态 | 耗时: ${(summary.elapsedMs / 1000).toFixed(2)}s`
  );
  console.log('====================================================================================');
  console.log('状态                 | 总评    | L1/L2/Audit P0 | 整图差异  | 前景差异  | L4 动效');
  console.log('------------------------------------------------------------------------------------');
  for (const row of summary.states) {
    const st = String(row.state).padEnd(20);
    const vd = String(row.verdict).padEnd(7);
    const p0 = `${row.l1P0}/${row.l2P0}/${row.auditP0}`.padEnd(14);
    const dAll = String(row.l3DiffPercent).padEnd(9);
    const dFg = String(row.l3ForegroundDiffPercent).padEnd(9);
    console.log(`${st} | ${vd} | ${p0} | ${dAll} | ${dFg} | ${row.l4Verdict}`);
  }
  console.log('------------------------------------------------------------------------------------');
  console.log(`📁 汇总报告: ${path.join(summary.outDir, 'summary.json')}`);
  if (summary.receipt && summary.receipt.passed) {
    console.log(`🪪 验收凭证已签发: ${summary.receipt.path}`);
  } else if (summary.receipt && Array.isArray(summary.receipt.missingStates) && summary.receipt.missingStates.length > 0) {
    console.log(`⚠️ 仅部分状态通过（尚缺: ${summary.receipt.missingStates.join(', ')}），暂未解锁壳层门禁，请运行 --all-states 补全`);
  }
  console.log(`${icon} 总评: ${summary.verdict} (PASS: ${summary.passedCount}, WARN: ${summary.warnCount}, BLOCKED: ${summary.blockedCount})\n`);
}

if (require.main === module) {
  const opts = parseCliArgs(process.argv);
  const isBatchMode = Boolean(opts.batchFile);
  const isAllStatesMode = Boolean(opts.allStates);
  const invalidSingle = !isBatchMode && (!opts.file || !opts.product || !opts.snapshot);

  if (opts.help || invalidSingle) {
    console.log(`
🔬 MDSS Verify Render — 通用渲染态三层视觉与结构校验器

用法:
  # 单状态校验
  node scripts/verify-render.js <TSX或Story文件> --product <id> --snapshot <snapshot-id> [--state rest|open:Solutions] [--verify-motion] [--out <输出目录>] [--json]

  # 批量全状态复用模式（1 次 Vite + 1 次 Chromium）
  node scripts/verify-render.js <TSX或Story文件> --product <id> --snapshot <snapshot-id> --all-states [--verify-motion] [--out <输出目录>] [--json]

  # 多 Snapshot 清单批量模式（共享 1 次 Chromium 实例）
  node scripts/verify-render.js --batch <manifest.json> [--product <默认产品id>] [--out <输出目录>] [--json]
`);
    process.exit(opts.help ? 0 : 1);
  }

  if (isBatchMode) {
    verifyRenderBatch(opts)
      .then((batchSummary) => {
        if (opts.json) {
          console.log(JSON.stringify(batchSummary, null, 2));
        } else {
          for (const s of batchSummary.results) printAllStatesTable(s);
          const icon = batchSummary.verdict === 'PASS' ? '✅' : batchSummary.verdict === 'WARN' ? '⚠️' : '❌';
          console.log(
            `${icon} 批量清单总评: ${batchSummary.verdict} | 快照: ${batchSummary.totalSnapshots} 个 (${batchSummary.totalStates} 态) | 总耗时: ${(batchSummary.elapsedMs / 1000).toFixed(2)}s\n`
          );
        }
        process.exit(batchSummary.verdict === 'BLOCKED' ? 1 : 0);
      })
      .catch((err) => {
        console.error(`❌ 批量渲染态校验失败: ${err.message}`);
        process.exit(1);
      });
  } else if (isAllStatesMode) {
    verifyRenderAllStates(opts)
      .then((summary) => {
        if (opts.json) {
          console.log(JSON.stringify(summary, null, 2));
        } else {
          printAllStatesTable(summary);
        }
        process.exit(summary.verdict === 'BLOCKED' ? 1 : 0);
      })
      .catch((err) => {
        console.error(`❌ 全状态渲染校验失败: ${err.message}`);
        process.exit(1);
      });
  } else {
    verifyRender(opts)
      .then((report) => {
        if (opts.json) {
          console.log(JSON.stringify(report, null, 2));
        } else {
          const icon = report.verdict === 'PASS' ? '✅' : report.verdict === 'WARN' ? '⚠️' : '❌';
          console.log(`\n🔬 MDSS 渲染态三层校验 | 产品: ${report.product} | 快照: ${report.snapshot} | 状态: ${report.state}`);
          console.log('====================================================');
          console.log(`[L1 DOM 结构] ${report.layers.l1.passed ? '✅ PASS' : '❌ FAIL'} (P0: ${report.layers.l1.p0Count}, P1: ${report.layers.l1.p1Count})`);
          for (const c of report.layers.l1.checks) {
            console.log(`   ${c.passed ? '✓' : '✗'} [${c.severity}:${c.id}] ${c.message} (期望: ${c.expected}, 实测: ${c.actual})`);
          }
          console.log(`[L2 ComputedStyle] ${report.layers.l2.passed ? '✅ PASS' : '❌ FAIL'} (P0: ${report.layers.l2.p0Count}, P1: ${report.layers.l2.p1Count})`);
          for (const c of report.layers.l2.checks) {
            console.log(`   ${c.passed ? '✓' : '✗'} [${c.severity}:${c.id}] ${c.message} (期望: ${c.expected}, 实测: ${c.actual})`);
          }
          const auditLayer = report.layers.audit;
          if (auditLayer && auditLayer.available) {
            console.log(
              `[Audit 6 维全量节点审计] ${auditLayer.passed ? '✅ PASS' : '❌ FAIL'} (匹配: ${auditLayer.matchedCount}/${auditLayer.expectedCount}, P0: ${auditLayer.p0Count}, P1: ${auditLayer.p1Count})`
            );
            for (const c of auditLayer.checks) {
              console.log(`   ${c.passed ? '✓' : '✗'} [${c.severity}:${c.id}] ${c.message}`);
            }
          }
          const l3 = report.layers.l3;
          if (l3.available) {
            const fgNote = l3.foregroundExceeded
              ? ` [⚠️ 前景超标 > ${((l3.foregroundThreshold || 0.2) * 100).toFixed(0)}%]`
              : '';
            console.log(
              `[L3 Pixel Diff] ${l3.passed ? '✅ PASS' : '⚠️ WARN'} 整图差异: ${l3.diffPercent} | 前景掩码差异: ${l3.foregroundDiffPercent || '-'}${fgNote} (热点分区: ${l3.hotspotCell || '-'} ${typeof l3.maxCellDiff === 'number' ? (l3.maxCellDiff * 100).toFixed(1) + '%' : ''}, 阈值: ${(l3.threshold * 100).toFixed(1)}%${l3.hasCommercialFallback ? ', 商业字体回退分级阈值' : ''})`
            );
            if (report.artifacts.sideBySidePng) {
              console.log(`   🖼️ 三联对比图: ${report.artifacts.sideBySidePng}`);
            }
          } else {
            console.log(`[L3 Pixel Diff] ⏭️ SKIP (${l3.reason})`);
          }
          const l4 = report.layers.l4;
          if (l4 && l4.available) {
            console.log(`[L4 Motion 动效] ${l4.passed ? '✅ PASS' : '❌ FAIL'} (P0: ${l4.p0Count}, P1: ${l4.p1Count})`);
            for (const c of l4.checks) {
              console.log(`   ${c.passed ? '✓' : '✗'} [${c.severity}:${c.id}] ${c.message} (期望: ${c.expected}, 实测: ${c.actual})`);
            }
          }
          console.log(`📁 产物目录: ${report.artifacts.outDir}`);
          if (report.receipt && report.receipt.passed) {
            console.log(`🪪 验收凭证已签发: ${report.receipt.path}`);
          } else if (report.receipt && Array.isArray(report.receipt.missingStates) && report.receipt.missingStates.length > 0) {
            console.log(`⚠️ 单态通过但尚缺必验状态 (${report.receipt.missingStates.join(', ')})，暂未解锁壳层门禁，请运行 --all-states`);
          }
          console.log('====================================================');
          console.log(`${icon} 总评: ${report.verdict}\n`);
        }
        process.exit(report.verdict === 'BLOCKED' ? 1 : 0);
      })
      .catch((err) => {
        console.error(`❌ 渲染态校验失败: ${err.message}`);
        process.exit(1);
      });
  }
}

module.exports = {
  evaluateL1DomStructure,
  evaluateL2ComputedStyles,
  evaluateFullNodeAudit,
  evaluateL4Motion,
  computePixelDiff,
  composeSideBySidePng,
  parseCliArgs,
  buildAllStatesSummary,
  verifyRender,
  verifyRenderAllStates,
  verifyRenderBatch,
  writeVerifyReceipt,
  readVerifyReceipts,
};
