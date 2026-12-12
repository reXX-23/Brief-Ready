export type SetupData = { name: string; dob: string; role: string; workspace: string };
export type SetupProfile = {
  user_id: string;
  name: string;
  dob: string | null;
  role: string | null;
  workspace: string | null;
  completed_at: string | null;
  updated_at: string;
};

export function profileDraft(profile: SetupProfile): SetupData {
  return { name: profile.name, dob: profile.dob || "", role: profile.role || "",
    workspace: profile.workspace || "" };
}

export const setupSteps = [
  { field: "name", path: "/setup/name" },
  { field: "dob", path: "/setup/dob" },
  { field: "role", path: "/setup/role" },
  { field: "workspace", path: "/setup/workspace" },
] as const;

export function nextSetupStep(data: SetupData) {
  return setupSteps.find((step) => !data[step.field].trim())?.path || "/setup/workspace";
}
