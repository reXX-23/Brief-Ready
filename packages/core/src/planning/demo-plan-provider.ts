import type { ApplicationPlan, PlanItem, PlanProvider, PlanRevision } from "../types/planning";
import { createAbortError, generateId } from "../utils/id";

export const DEMO_GENERATION_MS = 30_000;

function wait(milliseconds: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(createAbortError("Cancelled"));
      return;
    }
    function abort() {
      clearTimeout(timer);
      reject(createAbortError("Cancelled"));
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, milliseconds);
    signal.addEventListener("abort", abort, { once: true });
  });
}

const item = (id: string, name: string, purpose: string): PlanItem => ({ id, name, purpose, selected: true });

function buildPlan(prompt: string, category: string): ApplicationPlan {
  const shopping = /shop|store|cloth|fashion|ecommerce|e-commerce|handmade/i.test(prompt);
  const booking = /book|appointment|reservation/i.test(prompt);
  const handmade = /handmade|hand-made/i.test(prompt);
  const clothing = /cloth|fashion|dress|apparel/i.test(prompt);
  const name = shopping
    ? handmade && clothing
      ? "Handmade Clothing Store"
      : clothing
        ? "Clothing Store"
        : "Online Store"
    : booking
      ? "Appointment Booking"
      : category === "App"
        ? "My Application"
        : "My Website";
  const pages = shopping
    ? [
        item("home", "Home", "Introduce the brand, highlight collections, and help customers start shopping."),
        item("shop", "Shop", "Browse and filter the product collection."),
        item("product-details", "Product details", "Show photos, prices, available sizes, materials, and care instructions."),
        item("cart", "Cart", "Review selected items, adjust quantities, and see the order total."),
        item("checkout", "Checkout", "Collect delivery information and complete an order."),
        item("customer-account", "Customer account", "Manage profile details, addresses, and previous orders."),
      ]
    : booking
      ? [
          item("home", "Home", "Explain the service and help visitors get started."),
          item("services", "Services", "Explore available services, durations, and pricing."),
          item("booking", "Booking", "Choose a service, date, and available appointment time."),
          item("account", "My bookings", "View and manage upcoming appointments."),
        ]
      : [
          item("home", "Home", "Introduce the project and its main value."),
          item("about", "About", "Explain who the project is for and why it exists."),
          item("services", "Services", "Present the main offering and help visitors choose a next step."),
          item("contact", "Contact", "Let visitors ask questions and get in touch."),
        ];
  const features = shopping
    ? [
        item("product-search", "Product search & filters", "Find products by keyword, category, size, and price."),
        item("size-selection", "Size & stock selection", "Choose a size and see availability before adding an item to the cart."),
        item("payment", "Secure checkout", "Complete a purchase using the payment methods you choose."),
        item("order-updates", "Order confirmations", "Give customers a clear order summary and confirmation."),
      ]
    : booking
      ? [
          item("availability", "Live availability", "Show available appointment slots."),
          item("reminders", "Booking reminders", "Send a reminder before an appointment."),
          item("cancellation", "Manage appointments", "Let customers reschedule or cancel an appointment."),
        ]
      : [
          item("responsive", "Responsive layout", "Make the experience work on desktop and mobile."),
          item("contact-form", "Contact form", "Collect questions and enquiries."),
          item("content", "Editable content", "Keep the project's content up to date."),
        ];
  return {
    name,
    summary: shopping
      ? `A website where customers can discover ${handmade ? "handmade " : ""}${clothing ? "clothes" : "products"}, ${clothing ? "select sizes, " : ""}and place orders.`
      : booking
        ? "A simple way for customers to discover services, choose a time, and manage their appointments."
        : `A focused ${category.toLowerCase()} project based on your idea. Refine this starting structure to match your audience and goals.`,
    pages,
    features,
    questions: shopping
      ? [
          { id: "payments", question: "Which payment methods should customers be able to use?", answer: "" },
          { id: "shipping", question: "Where will you ship, and how will delivery be priced?", answer: "" },
          { id: "inventory", question: "Are items made to order or available from existing stock?", answer: "" },
        ]
      : [
          { id: "audience", question: "Who is the primary audience for this project?", answer: "" },
          { id: "goal", question: "What is the most important action a user should complete?", answer: "" },
          { id: "launch", question: "What needs to be included in the first release?", answer: "" },
        ],
  };
}

function revisePlan(plan: ApplicationPlan, instruction: string): PlanRevision {
  const text = instruction.trim();
  const title = text.match(/(?:rename (?:the )?(?:app|application|project)|(?:change|set) (?:the )?(?:title|name)) to ["']?(.+?)["']?[.!]?$/i);
  if (title)
    return {
      plan: { ...plan, name: title[1]!.trim().slice(0, 120) },
      reply: "Updated the application name. You can edit it again in the summary.",
      changed: true,
    };
  const remove = text.match(/(?:remove|exclude|unselect|deselect) (?:the )?(.+?)(?: page| feature)?[.!]?$/i);
  if (remove) {
    const term = remove[1]!.toLowerCase().replace(/^(a|an) /, "");
    let changed = false;
    const unselect = (entry: PlanItem) => {
      if (entry.name.toLowerCase().includes(term)) {
        changed = true;
        return { ...entry, selected: false };
      }
      return entry;
    };
    const next = { ...plan, pages: plan.pages.map(unselect), features: plan.features.map(unselect) };
    if (changed)
      return {
        plan: next,
        reply: `Removed ${remove[1]} from the selected scope. Its row is still available if you want to include it later.`,
        changed,
      };
  }
  if (/simplify|mvp|first release|essentials only/i.test(text))
    return {
      plan: {
        ...plan,
        pages: plan.pages.map((entry) => ({ ...entry, selected: !/account|about/i.test(entry.name) })),
        features: plan.features.map((entry, index) => ({ ...entry, selected: index < 3 })),
      },
      reply:
        "Simplified the first release. Optional account/about pages and extra features have been unselected; you can restore them at any time.",
      changed: true,
    };
  const page = text.match(/add (?:a |an |the )?(.+?) page[.!]?$/i);
  const canAdd = /\b(?:add|include)\b/i.test(text);
  const known =
    canAdd && /wishlist/i.test(text)
      ? ["Wishlist", "Let customers save products to revisit later."]
      : canAdd && /reviews/i.test(text)
        ? ["Product reviews", "Let customers read and leave feedback on products."]
        : canAdd && /size guide/i.test(text)
          ? ["Size guide", "Help customers choose a size with measurements and fit information."]
          : null;
  const feature = text.match(/add (?:a |an |the )?(.+?)(?: feature)?[.!]?$/i);
  if (page || known || feature) {
    const name = (page?.[1] ?? known?.[0] ?? feature?.[1] ?? "").trim().slice(0, 100);
    const collection = page ? "pages" : "features";
    if (name) {
      const existing = plan[collection].find((entry) => entry.name.toLowerCase() === name.toLowerCase());
      if (plan[collection].length >= 30 && !existing)
        return { plan, reply: "This section already has 30 items. Remove one before adding another.", changed: false };
      const entries = existing
        ? plan[collection].map((entry) => (entry.id === existing.id ? { ...entry, selected: true } : entry))
        : [
            ...plan[collection],
            item(
              generateId(),
              name.charAt(0).toUpperCase() + name.slice(1),
              known?.[1] ?? `Describe the purpose of ${name.toLowerCase()} for your project.`
            ),
          ];
      return {
        plan: { ...plan, [collection]: entries },
        reply: `Added ${name} to your ${collection}. You can adjust its purpose or selection in the details tab.`,
        changed: true,
      };
    }
  }
  return {
    plan,
    reply:
      'This is a local demo, so chat supports focused changes. Try "Add a wishlist page", "Add product reviews", "Remove customer account", "Simplify for MVP", or "Change the name to My Store". You can edit every field directly.',
    changed: false,
  };
}

export const demoPlanProvider: PlanProvider = {
  async generate({ prompt, category }, signal) {
    await wait(DEMO_GENERATION_MS, signal);
    if (!prompt.trim()) throw new Error("Describe your idea before creating a plan.");
    return buildPlan(prompt, category);
  },
  async revise(plan, instruction, signal) {
    await wait(900, signal);
    return revisePlan(plan, instruction);
  },
};
