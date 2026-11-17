/**
 * MoArk Figma 规范纠正脚本 (Figma Console / Plugin Script)
 * ------------------------------------------------------------------
 * 用途：直接在 Figma 客户端执行，一键纠正文件中 Primary 主色与 Running 状态色的历史偏差。
 *
 * 执行步骤：
 * 1. 在 Figma 中打开 "MoArk Design System" (key: lSA7p2jnDxwymLKJC2AKX4)。
 * 2. 菜单栏选择: Plugins -> Development -> Open Console (或快捷键 Option + Command + I)。
 * 3. 将本文件的全部代码复制粘贴到控制台 (Console) 中回车运行即可！
 */

(function syncMoArkFigmaTokens() {
  console.log("🚀 开始同步纠正 MoArk Figma 设计系统规范...");

  let updatedCount = 0;

  // 1. 纠正 Paint Style: ui/color/primary (ID: 3454:8004) -> #2563eb
  const primaryStyle = figma.getStyleById("3454:8004");
  if (primaryStyle) {
    primaryStyle.paints = [{
      type: "SOLID",
      color: { r: 37 / 255, g: 99 / 255, b: 235 / 255 } // #2563eb
    }];
    console.log("✅ 成功更新 Style: ui/color/primary 为 #2563eb");
    updatedCount++;
  } else {
    console.warn("⚠️ 未找到 Style: 3454:8004");
  }

  // 2. 纠正 Button ComponentSet (ID: 1:85) 中 default 变体与 hover 变体
  const buttonSet = figma.getNodeById("1:85");
  if (buttonSet && buttonSet.type === "COMPONENT_SET") {
    for (const child of buttonSet.children) {
      // 默认 default 态 -> #2563eb
      if (child.name.includes("type=default, state=Default")) {
        child.fills = [{
          type: "SOLID",
          color: { r: 37 / 255, g: 99 / 255, b: 235 / 255 } // #2563eb
        }];
        console.log("✅ 成功更新 Button default 变体底色为 #2563eb");
        updatedCount++;
      }
      // primary hover 态 -> #1d4ed8
      if (child.name.includes("type=primary button, state=hover")) {
        child.fills = [{
          type: "SOLID",
          color: { r: 29 / 255, g: 78 / 255, b: 216 / 255 } // #1d4ed8
        }];
        console.log("✅ 成功更新 Button primary hover 变体底色为 #1d4ed8");
        updatedCount++;
      }
    }
  }

  // 3. 纠正 Status-APP 中 Running 状态 (ID: 2782:10924) -> Green 体系
  const statusAppRunning = figma.getNodeById("2782:10924");
  if (statusAppRunning) {
    const statusBox = statusAppRunning.findOne(n => n.name === "Status");
    if (statusBox) {
      statusBox.fills = [{
        type: "SOLID",
        color: { r: 240 / 255, g: 253 / 255, b: 244 / 255 } // #f0fdf4 (green-50)
      }];
    }
    const statusText = statusAppRunning.findOne(n => n.type === "TEXT");
    if (statusText) {
      statusText.fills = [{
        type: "SOLID",
        color: { r: 34 / 255, g: 197 / 255, b: 94 / 255 } // #22c55e (green-500)
      }];
    }
    console.log("✅ 成功更新 Status-APP: Running 状态为 Green (#22c55e / #f0fdf4)");
    updatedCount++;
  }

  // 4. 纠正 Status-Endpoints (Default 主题) Running 状态 (ID: 1419:4012)
  const statusEndpointsRunning = figma.getNodeById("1419:4012");
  if (statusEndpointsRunning) {
    const statusBox = statusEndpointsRunning.findOne(n => n.name === "Status");
    if (statusBox) {
      statusBox.fills = [{
        type: "SOLID",
        color: { r: 240 / 255, g: 253 / 255, b: 244 / 255 } // #f0fdf4
      }];
    }
    const statusText = statusEndpointsRunning.findOne(n => n.type === "TEXT");
    if (statusText) {
      statusText.fills = [{
        type: "SOLID",
        color: { r: 34 / 255, g: 197 / 255, b: 94 / 255 } // #22c55e
      }];
    }
    console.log("✅ 成功更新 Status-Endpoints: Running (Default) 为 Green");
    updatedCount++;
  }

  // 5. 纠正 Status-Endpoints (Dark 主题) Running 状态 (ID: 7150:7014)
  const statusEndpointsRunningDark = figma.getNodeById("7150:7014");
  if (statusEndpointsRunningDark) {
    const statusBox = statusEndpointsRunningDark.findOne(n => n.name === "Status");
    if (statusBox) {
      statusBox.fills = [{
        type: "SOLID",
        color: { r: 34 / 255, g: 197 / 255, b: 94 / 255 } // 实色底 green-500
      }];
    }
    const statusText = statusEndpointsRunningDark.findOne(n => n.type === "TEXT");
    if (statusText) {
      statusText.fills = [{
        type: "SOLID",
        color: { r: 240 / 255, g: 253 / 255, b: 244 / 255 } // 浅色字 green-50
      }];
    }
    console.log("✅ 成功更新 Status-Endpoints: Running (Dark) 为实色 Green");
    updatedCount++;
  }

  console.log(`🎉 纠正完毕！共更新了 ${updatedCount} 处核心节点。请保存文件。`);
})();
