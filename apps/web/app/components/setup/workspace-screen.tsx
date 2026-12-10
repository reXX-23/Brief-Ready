import TextStep from "./text-step";

export default function WorkspaceScreen() {
  return <TextStep field="workspace" step={4} title="Name your workspace" description="A home for your projects, briefs, and next big ideas." label="Workspace name" placeholder="e.g. Acme Studio" backHref="/setup/role" nextHref="/setup/complete" buttonLabel="Finish setup" />;
}
