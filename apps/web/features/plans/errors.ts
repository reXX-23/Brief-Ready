import { AuthError } from "../auth/api";

// Plan restrictions are explained by the pricing dialog, not save-error banners.
export class PlanRequiredError extends AuthError {}
