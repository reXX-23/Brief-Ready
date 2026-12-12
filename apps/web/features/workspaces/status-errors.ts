export const statusUpdateRequiredMessage = "The server needs an update before status options can be created or deleted. Your changes have not been saved.";
export const columnUpdateRequiredMessage = "The server needs an update before column names can be saved. Your changes have not been saved.";

export function rejectsColumnLabels(failure: unknown): boolean {
  if (!failure || typeof failure !== "object" || !("detail" in failure) || !Array.isArray(failure.detail)) return false;
  return failure.detail.some((issue: unknown) => !!issue && typeof issue === "object" && "type" in issue && issue.type === "extra_forbidden" && "loc" in issue && Array.isArray(issue.loc) && issue.loc.includes("columnLabels"));
}

export function rejectsStatusOptions(failure: unknown): boolean {
  if (!failure || typeof failure !== "object" || !("detail" in failure) || !Array.isArray(failure.detail)) return false;
  return failure.detail.some((issue: unknown) => !!issue && typeof issue === "object" && "type" in issue && issue.type === "extra_forbidden" && "loc" in issue && Array.isArray(issue.loc) && issue.loc.includes("statusOptions"));
}
