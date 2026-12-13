type MenuItem = { title: string; description: string; href?: string };

type Menu = { label: string; items: MenuItem[]; href?: never } | { label: string; href: string; items?: never };

export const menus: Menu[] = [
  {
    label: "Briefs",
    items: [
      { title: "Project briefs", description: "Give unclear requests a clear starting point.", href: "/project-briefs" },
      { title: "Scope questions", description: "Confirm deliverables, budget and timing.", href: "/scope-questions" },
    ],
  },
  {
    label: "Who it's for",
    items: [
      { title: "Freelancers", description: "Start your next client project with clarity.", href: "/freelancers" },
      { title: "Designers", description: "Align on direction before the first design.", href: "/designers" },
      { title: "Development teams", description: "Understand the requirements before building.", href: "/development-teams" },
    ],
  },
  {
    label: "Pricing",
    href: "/pricing",
  },
  {
    label: "Guides",
    items: [
      { title: "Getting started", description: "Paste a client request and create a starting brief.", href: "/getting-started" },
      { title: "Briefing checklist", description: "Confirm scope, deadlines, budget and approvals.", href: "/briefing-checklist" },
    ],
  },
];
