import * as React from "react";
import { ProductAppShell, DEFAULT_NAV_ITEMS } from "../blocks/app-shell";
import { ProductPageToolbar, ProductActivityTimeline, ProductChatComposerBlock } from "../blocks/core-blocks";

export function AiWorkspacePage() {
  const [activeNav, setActiveNav] = React.useState((DEFAULT_NAV_ITEMS[0] && DEFAULT_NAV_ITEMS[0].id) || "/");
  return (
    <ProductAppShell workspaceName="Skills.sh" activeNavId={activeNav} onSelectNav={setActiveNav}>
      <ProductPageToolbar title="Skills.sh · AI 协同工作台" showQuickChat={false} />
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-between gap-4 overflow-y-auto p-6">
        <ProductActivityTimeline
          events={[
            { id: "m1", actor: "Skills.sh Agent", time: "刚刚", summary: "已汇总本周 5 份重点合同与 3 笔待对账账单，可直接让我生成续约提醒或导出对账表。" },
          ]}
        />
        <ProductChatComposerBlock />
      </div>
    </ProductAppShell>
  );
}
export default AiWorkspacePage;
