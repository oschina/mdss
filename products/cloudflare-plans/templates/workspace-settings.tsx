import * as React from "react";
import { Save } from "lucide-react";
import { ProductButton } from "../components/actions-nav";
import { ProductAppShell, DEFAULT_NAV_ITEMS } from "../blocks/app-shell";
import { ProductPageToolbar, ProductSettingsFormSection } from "../blocks/core-blocks";

export function WorkspaceSettingsPage() {
  const [activeNav, setActiveNav] = React.useState(
    (DEFAULT_NAV_ITEMS[DEFAULT_NAV_ITEMS.length - 1] && DEFAULT_NAV_ITEMS[DEFAULT_NAV_ITEMS.length - 1].id) || "/settings"
  );
  const [wsName, setWsName] = React.useState("Cloudflare Plans");
  const [autoSync, setAutoSync] = React.useState(true);

  return (
    <ProductAppShell workspaceName={wsName} activeNavId={activeNav} onSelectNav={setActiveNav}>
      <ProductPageToolbar
        title="Workspace Settings · General"
        actions={
          <ProductButton variant="primary">
            <Save className="h-3.5 w-3.5" />
            <span>Save Changes</span>
          </ProductButton>
        }
      />
      <div className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto p-6">
        <ProductSettingsFormSection
          title="General & Automation"
          description="Changes apply immediately to all workspace members."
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
