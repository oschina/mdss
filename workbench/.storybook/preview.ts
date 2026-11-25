import type { Preview } from "@storybook/react";
import { withThemeByClassName } from "@storybook/addon-themes";
import "../src/styles/globals.css";

const preview: Preview = {
  parameters: {
    actions: { argTypesRegex: "^on[A-Z].*" },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    backgrounds: { disable: true }, // 由 theme class 接管背景
    layout: "centered",
    options: {
      storySort: {
        order: [
          "Docs",
          [
            "01. 欢迎来到 MDSS (Introduction)",
            "02. 多角色上手实操秘籍 (Role-Based Playbooks)",
            "03. 四层视觉语言与通用样式 (Tokens & Visual System)",
            "04. 跨产品通用 B 端铁律 (Universal Laws)",
            "05. 通用 B 端页面骨架与打包 (Archetypes & Bundle)",
            "06. 常见问题与避坑 (FAQ & Troubleshooting)",
            "07. 通用底座与产品档案包 (Core & Product Packs)",
            "08. 5 分钟给任意新产品建档 (Onboard Product)",
            "09. 增量更新与越用越成熟 (Update & Evolve)",
            "10. 页面自动质检与 MCP 接入 (Verify & MCP)",
            "11. 存量老项目接入指南 (Connect Existing Repo)",
          ],
          "Templates",
          "Blocks",
          "Components",
        ],
      },
    },
  },
  decorators: [
    withThemeByClassName({
      themes: {
        Light: "",
        Dark: "dark",
      },
      defaultTheme: "Light",
    }),
  ],
};

export default preview;
