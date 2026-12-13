type MenuItem = { title: string; description: string; href?: string };

export const menus: { label: string; items: MenuItem[] }[] = [
  {
    label: "Briefs",
    items: [
      { title: "Project briefs", description: "Give unclear requests a clear starting point.", href: "/project-briefs" },
      { title: "Scope questions", description: "Confirm deliverables, budget and timing." },
    ],
  },
  {
    label: "Who it's for",
    items: [
      { title: "Freelancers", description: "Start your next client project with clarity." },
      { title: "Designers", description: "Align on direction before the first design." },
      { title: "Development teams", description: "Understand the requirements before building." },
    ],
  },
  {
    label: "Workflow",
    items: [
      { title: "Capture the request", description: "Start with your client's message, in their own words." },
      { title: "Clarify the scope", description: "Create a starting brief and confirm the open questions." },
    ],
  },
  {
    label: "Guides",
    items: [
      { title: "Getting started", description: "Paste a client request and create a starting brief." },
      { title: "Briefing checklist", description: "Confirm scope, deadlines, budget and approvals." },
    ],
  },
];
