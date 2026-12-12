import type { Brief, BriefQuestion } from "../types/workspace";
import { briefQuestions } from "./brief-fields";

export type Template = {
  name: string;
  category: string;
  description: string;
  request: string;
  answers?: Record<string, string>;
  questions?: readonly BriefQuestion[];
};

export const templates: Template[] = [
  {
    name: "Fashion shopping app",
    category: "App",
    description: "An editable brief for a fashion shopping app, from product discovery to checkout.",
    request:
      "Build a mobile-first fashion shopping app where customers can discover clothing, choose the right size, save favorites, and complete a purchase. Start with a focused first release for one retail brand.",
    answers: {
      overview:
        "A mobile-first shopping experience for one fashion brand, covering browsing, product selection, checkout, and order tracking.",
      goal: "Help shoppers find outfits they like and buy with confidence. Track completed purchases, checkout completion, and use of saved items.",
      audience:
        "Style-conscious shoppers who browse on mobile and need clear imagery, reliable sizing information, and a straightforward purchase flow.",
      deliverables:
        "User flows, a reusable UI kit, high-fidelity screens, a clickable prototype, and an implementation-ready brief for catalog, product detail, wishlist, cart, checkout, and orders.",
      constraints:
        "First release: one brand, one product catalog, one shipping region, and an existing payment provider. Multi-vendor selling, virtual try-on, a social feed, and AI styling are outside the first release.",
      catalog:
        "Browse categories and collections. Search products and filter by size, color, price, and availability. Product pages include photos, fabric and care details, stock, pricing, and a size guide.",
      wishlist:
        "Save favorite products and move a saved item into the cart. Show when a saved size or color is unavailable.",
      checkout:
        "Support size and color selection, editable cart quantities, guest checkout, address entry, delivery options, payment, and a clear order confirmation.",
      orders:
        "Show order history and order details with the status supplied by the store. Link to shipment tracking and explain the returns process.",
      references:
        "Use an image-led catalog, readable product details, and accessible controls. Replace this direction with your own brand assets and references.",
    },
    questions: [
      ...briefQuestions,
      { id: "catalog", section: "Scope", label: "Catalog & product discovery", hint: "Describe browsing, search, filters, and product information." },
      { id: "wishlist", section: "Scope", label: "Wishlist & saved items", hint: "Describe how shoppers save and revisit products." },
      { id: "checkout", section: "Scope", label: "Cart & checkout", hint: "Describe the purchase flow, payment, and delivery options." },
      { id: "orders", section: "Scope", label: "Orders & returns", hint: "Describe order history, tracking, and returns." },
    ],
  },
  {
    name: "A website that works harder",
    category: "Website",
    description: "Give your next website a clear direction.",
    request: "We need a website for our business.\n\nOur audience is:\nOur main goal is:\nPages we need:\nOur timeline and budget:",
  },
  {
    name: "Your next app idea",
    category: "App",
    description: "Turn a big idea into a focused product.",
    request: "We want to build an app that helps people with:\n\nOur users are:\nThe core features are:\nPlatforms:\nOur timeline and budget:",
  },
  {
    name: "A brand with a point of view",
    category: "Design",
    description: "Align on the look, feel, and deliverables.",
    request: "We need a new visual identity for:\n\nOur audience is:\nWe want the brand to feel:\nDeliverables we need:\nOur timeline and budget:",
  },
  {
    name: "A campaign worth noticing",
    category: "Campaign",
    description: "Bring the message and the audience together.",
    request: "We are launching a campaign for:\n\nOur audience is:\nThe message is:\nChannels and deliverables:\nOur timeline and budget:",
  },
];

const starterAnswers: Record<string, Record<string, string>> = {
  Website: {
    overview: "A clear, responsive website for the business.",
    goal: "Help visitors understand the offer and take the next step.",
    deliverables: "Home page, services or product pages, about page, and contact form.",
    constraints: "Confirm hosting, content ownership, accessibility, and supported browsers.",
  },
  App: {
    overview: "An app focused on one core user need.",
    goal: "Help users complete the core task with as little friction as possible.",
    deliverables: "Core user flow, onboarding, main screens, and a working prototype.",
    constraints: "Confirm target platforms, integrations, data requirements, and release scope.",
  },
  Design: {
    overview: "A visual identity that clearly represents the brand.",
    goal: "Create a consistent, recognizable look across key brand touchpoints.",
    deliverables: "Logo concepts, color palette, typography, and a short brand guide.",
    constraints: "Confirm usage rights, file formats, and the number of review rounds.",
  },
  Campaign: {
    overview: "A campaign built around a clear message and audience.",
    goal: "Communicate the offer and encourage a measurable audience action.",
    deliverables: "Campaign concept, key messaging, and creative assets for selected channels.",
    constraints: "Confirm channels, asset specifications, approvals, and reporting needs.",
  },
};

export function createTemplateBrief(template: Template, id: string, createdAt: string): Brief {
  return {
    id,
    createdAt,
    title: template.name,
    category: template.category,
    request: template.request,
    templateName: template.name,
    questions: (template.questions ?? briefQuestions).map((question) => ({ ...question })),
    answers: { ...starterAnswers[template.category], ...template.answers },
  };
}
