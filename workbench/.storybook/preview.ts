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
            "03. 视觉语言与设计基元 (Tokens & Visual System)",
            "04. 28 条不可妥协铁律 (28 Iron Laws · Dos & Don'ts)",
            "05. 5 大生产级模板画廊 (Template Gallery & Scaffolding)",
            "06. 新手常见问题与避坑 (FAQ & Troubleshooting)",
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
