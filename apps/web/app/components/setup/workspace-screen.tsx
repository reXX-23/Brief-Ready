import TextStep from "./text-step";

export default function WorkspaceScreen() {
  return <TextStep field="workspace" title="Name your workspace" label="Workspace name" placeholder="e.g. Acme Studio" backHref="/setup/role" nextHref="/setup/complete" buttonLabel="Create workspace" />;
}
