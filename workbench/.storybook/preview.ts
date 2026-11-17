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
            "01. Introduction",
            "02. Design Tokens",
            "03. 28 Iron Laws",
            "04. Templates & Scaffolding",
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
