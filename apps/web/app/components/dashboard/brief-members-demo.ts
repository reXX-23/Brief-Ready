// Display-only demo fixtures. Never persist these as real members or activity.
export const demoPeople = [
  { name: "Amaya Chen", role: "Owner", detail: "amaya@example.com", online: true },
  { name: "Noah Patel", role: "Designer", detail: "noah@example.com", online: true },
  { name: "Sofia Reed", role: "Strategist", detail: "sofia@example.com", online: false },
  { name: "Leo Martin", role: "Reviewer", detail: "leo@example.com", online: false },
];
export const demoActivity = [
  { id: "scope", person: demoPeople[0]!, action: "updated the project scope", context: "Added goals and clarified the deliverables.", time: "2 min ago", icon: "compose" },
  { id: "reference", person: demoPeople[1]!, action: "added a design reference", context: "Shared a direction for the first round of concepts.", time: "18 min ago", icon: "image" },
  { id: "review", person: demoPeople[3]!, action: "reviewed the brief", context: "Checked the requirements and project timeline.", time: "1 hour ago", icon: "check" },
  { id: "joined", person: demoPeople[2]!, action: "joined the project", context: "Ready to help shape the project strategy.", time: "Yesterday", icon: "person" },
] as const;

