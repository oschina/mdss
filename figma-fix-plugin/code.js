(async function run() {
  let updatedCount = 0;

  try {
    // 1. 查找并更新 Paint Style: ui/color/primary
    const localPaintStyles = figma.getLocalPaintStyles();
    const primaryStyle = localPaintStyles.find(
      (s) => s.name === "ui/color/primary" || s.id === "3454:8004"
    );
    if (primaryStyle) {
      primaryStyle.paints = [
        {
          type: "SOLID",
          color: { r: 37 / 255, g: 99 / 255, b: 235 / 255 }, // #2563eb
        },
      ];
      updatedCount++;
    }

    // 2. 更新 Button 组件集 (ID: 1:85)
    const buttonSet = figma.getNodeById("1:85");
    if (buttonSet && "children" in buttonSet) {
      for (const child of buttonSet.children) {
        if ("fills" in child) {
          if (child.name.includes("type=default, state=Default")) {
            child.fills = [
              {
                type: "SOLID",
                color: { r: 37 / 255, g: 99 / 255, b: 235 / 255 }, // #2563eb
              },
            ];
            updatedCount++;
          }
          if (child.name.includes("type=primary button, state=hover")) {
            child.fills = [
              {
                type: "SOLID",
                color: { r: 29 / 255, g: 78 / 255, b: 216 / 255 }, // #1d4ed8
              },
            ];
            updatedCount++;
          }
        }
      }
    }

    // 3. 更新 Status-APP 中 Running 状态 (ID: 2782:10924)
    const statusAppRunning = figma.getNodeById("2782:10924");
    if (statusAppRunning && "findOne" in statusAppRunning) {
      const statusBox = statusAppRunning.findOne((n) => n.name === "Status");
      if (statusBox && "fills" in statusBox) {
        statusBox.fills = [
          {
            type: "SOLID",
            color: { r: 240 / 255, g: 253 / 255, b: 244 / 255 }, // #f0fdf4
          },
        ];
        updatedCount++;
      }
      const statusText = statusAppRunning.findOne((n) => n.type === "TEXT");
      if (statusText && "fills" in statusText) {
        statusText.fills = [
          {
            type: "SOLID",
            color: { r: 34 / 255, g: 197 / 255, b: 94 / 255 }, // #22c55e
          },
        ];
        updatedCount++;
      }
    }

    // 4. 更新 Status-Endpoints (Default 主题) Running (ID: 1419:4012)
    const statusEndpointsRunning = figma.getNodeById("1419:4012");
    if (statusEndpointsRunning && "findOne" in statusEndpointsRunning) {
      const statusBox = statusEndpointsRunning.findOne((n) => n.name === "Status");
      if (statusBox && "fills" in statusBox) {
        statusBox.fills = [
          {
            type: "SOLID",
            color: { r: 240 / 255, g: 253 / 255, b: 244 / 255 }, // #f0fdf4
          },
        ];
        updatedCount++;
      }
      const statusText = statusEndpointsRunning.findOne((n) => n.type === "TEXT");
      if (statusText && "fills" in statusText) {
        statusText.fills = [
          {
            type: "SOLID",
            color: { r: 34 / 255, g: 197 / 255, b: 94 / 255 }, // #22c55e
          },
        ];
        updatedCount++;
      }
    }

    // 5. 更新 Status-Endpoints (Dark 主题) Running (ID: 7150:7014)
    const statusEndpointsRunningDark = figma.getNodeById("7150:7014");
    if (statusEndpointsRunningDark && "findOne" in statusEndpointsRunningDark) {
      const statusBox = statusEndpointsRunningDark.findOne((n) => n.name === "Status");
      if (statusBox && "fills" in statusBox) {
        statusBox.fills = [
          {
            type: "SOLID",
            color: { r: 34 / 255, g: 197 / 255, b: 94 / 255 }, // green-500
          },
        ];
        updatedCount++;
      }
      const statusText = statusEndpointsRunningDark.findOne((n) => n.type === "TEXT");
      if (statusText && "fills" in statusText) {
        statusText.fills = [
          {
            type: "SOLID",
            color: { r: 240 / 255, g: 253 / 255, b: 244 / 255 }, // green-50
          },
        ];
        updatedCount++;
      }
    }

    figma.closePlugin(
      `🎉 纠正成功！已同步更新 ${updatedCount} 处关键定义，请按 Cmd+S 保存。`
    );
  } catch (err) {
    figma.closePlugin(`❌ 纠正失败: ${err.message}`);
  }
})();
