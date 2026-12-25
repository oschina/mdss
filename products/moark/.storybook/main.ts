import type { StorybookConfig } from "@storybook/react-vite";
import path from "path";

const WORKBENCH_ROOT = path.resolve(__dirname, "../../../workbench");
const wbMod = (pkg: string) => path.resolve(WORKBENCH_ROOT, "node_modules", pkg);

const config: StorybookConfig = {
  stories: ["../stories/**/*.stories.@(js|jsx|mjs|ts|tsx)"],
  addons: [
    wbMod("@storybook/addon-essentials"),
    wbMod("@storybook/addon-themes"),
    wbMod("@storybook/addon-designs"),
  ],
  framework: {
    name: wbMod("@storybook/react-vite") as "@storybook/react-vite",
    options: {},
  },
  async viteFinal(config) {
    config.root = WORKBENCH_ROOT;
    config.esbuild = {
      ...config.esbuild,
      jsx: "automatic",
    };
    config.resolve = config.resolve || {};
    config.resolve.alias = {
      ...(Array.isArray(config.resolve.alias) ? {} : config.resolve.alias),
      "@": path.resolve(WORKBENCH_ROOT, "src"),
      "@templates": path.resolve(__dirname, "../../../06-templates"),
      react: wbMod("react"),
      "react-dom": wbMod("react-dom"),
      "lucide-react": wbMod("lucide-react"),
      "@radix-ui/react-select": wbMod("@radix-ui/react-select"),
      echarts: wbMod("echarts"),
      "@storybook/addon-themes": wbMod("@storybook/addon-themes"),
      "@storybook/react": wbMod("@storybook/react"),
    };
    config.server = {
      ...config.server,
      fs: {
        ...config.server?.fs,
        allow: [path.resolve(__dirname, "../../..")],
      },
    };
    return config;
  },
};

export default config;
