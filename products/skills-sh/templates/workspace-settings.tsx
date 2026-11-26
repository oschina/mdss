import * as React from "react";
import { Save } from "lucide-react";
import { ProductButton } from "../components/actions-nav";
import { ProductAppShell, DEFAULT_NAV_ITEMS } from "../blocks/app-shell";
import { ProductPageToolbar, ProductSettingsFormSection } from "../blocks/core-blocks";

export function WorkspaceSettingsPage() {
  const [activeNav, setActiveNav] = React.useState(
    (DEFAULT_NAV_ITEMS[DEFAULT_NAV_ITEMS.length - 1] && DEFAULT_NAV_ITEMS[DEFAULT_NAV_ITEMS.length - 1].id) || "/settings"
  );
  const [wsName, setWsName] = React.useState("Skills.sh");
  const [autoSync, setAutoSync] = React.useState(true);

  return (
    <ProductAppShell workspaceName={wsName} activeNavId={activeNav} onSelectNav={setActiveNav}>
      <ProductPageToolbar
        title="Workspace Settings · 常规设置"
        actions={
          <ProductButton variant="primary">
            <Save className="h-3.5 w-3.5" />
            <span>保存更改</span>
          </ProductButton>
        }
      />
      <div className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto p-6">
        <ProductSettingsFormSection
          title="基础信息与自动化"
          description="修改后立即对当前工作区全部成员生效。"
          workspaceName={wsName}
          onWorkspaceNameChange={setWsName}
          autoSync={autoSync}
          onAutoSyncChange={setAutoSync}
        />
      </div>
    </ProductAppShell>
  );
}
export default WorkspaceSettingsPage;
