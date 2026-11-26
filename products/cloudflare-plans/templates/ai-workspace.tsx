import * as React from "react";
import { ProductAppShell, DEFAULT_NAV_ITEMS } from "../blocks/app-shell";
import { ProductPageToolbar, ProductActivityTimeline, ProductChatComposerBlock } from "../blocks/core-blocks";

export function AiWorkspacePage() {
  const [activeNav, setActiveNav] = React.useState((DEFAULT_NAV_ITEMS[0] && DEFAULT_NAV_ITEMS[0].id) || "/");
  return (
    <ProductAppShell workspaceName="Cloudflare Plans" activeNavId={activeNav} onSelectNav={setActiveNav}>
      <ProductPageToolbar title="Cloudflare Plans · AI Workspace" showQuickChat={false} />
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-between gap-4 overflow-y-auto p-6">
        <ProductActivityTimeline
          events={[
            { id: "m1", actor: "Cloudflare Plans Assistant", time: "Just now", summary: "Summarized 5 active records and 3 pending items in Cloudflare Plans. Ask me to draft a summary or export a report." },
          ]}
        />
        <ProductChatComposerBlock />
      </div>
    </ProductAppShell>
  );
}
export default AiWorkspacePage;
