import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductChatComposerBlock } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/ChatComposerBlock", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <div className="w-[540px] space-y-5">
      <div className="space-y-1.5">
        <div className="text-caption text-muted-foreground">Interactive（悬停 / 点击聚焦体验实测 Focus 阴影抬升，输入文字激活发送按钮）</div>
        <ProductChatComposerBlock />
      </div>
      <div className="space-y-1.5">
        <div className="text-caption text-muted-foreground">Disabled 禁用态</div>
        <ProductChatComposerBlock disabled placeholder="当前对话已归档，无法继续输入..." />
      </div>
    </div>
  ),
};
