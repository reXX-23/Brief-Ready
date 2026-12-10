export const templates = [
  { name: "A website that works harder", category: "Website", description: "Give your next website a clear direction.", request: "We need a website for our business.\n\nOur audience is:\nOur main goal is:\nPages we need:\nOur timeline and budget:" },
  { name: "Your next app idea", category: "App", description: "Turn a big idea into a focused product.", request: "We want to build an app that helps people with:\n\nOur users are:\nThe core features are:\nPlatforms:\nOur timeline and budget:" },
  { name: "A brand with a point of view", category: "Design", description: "Align on the look, feel, and deliverables.", request: "We need a new visual identity for:\n\nOur audience is:\nWe want the brand to feel:\nDeliverables we need:\nOur timeline and budget:" },
  { name: "A campaign worth noticing", category: "Campaign", description: "Bring the message and the audience together.", request: "We are launching a campaign for:\n\nOur audience is:\nThe message is:\nChannels and deliverables:\nOur timeline and budget:" },
];

export type Template = typeof templates[number];
