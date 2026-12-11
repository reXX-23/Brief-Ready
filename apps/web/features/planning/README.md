# Application planning demo

The dashboard composer creates a saved draft and opens `/dashboard/briefs/[id]/plan` immediately. A cancellable 30-second demo preparation shows shimmer placeholders. There is no Gemini/API request or secret in the frontend.

## Feature boundaries

- `types.ts`: application plan, page/feature selections, clarification answers, chat, provider contract.
- `providers/demo-plan-provider.ts`: deterministic shopping/booking/general starter plans and focused chat commands. Preparation takes 30 seconds; revisions take about one second. Every UI surface labels this as a demo.
- `hooks/use-planning-session.ts`: reducer-based generation, cancellation, retry, edits, chat requests, save failures, and effect cleanup.
- `lib/normalize-session.ts`: safe local-storage hydration and payload limits.
- `lib/create-plan-draft.ts`: initial saved draft; preserves the original prompt.
- `lib/plan-brief.ts`: maps selected outputs and answers into existing brief questions while preserving unrelated manual details.
- `components/`: outline editing, loading state, and conversation pane.
- `planning-page.tsx`: route-level orchestration and responsive split workspace.

State and chat are saved through the existing browser workspace store. Reloading a ready plan restores it immediately; an interrupted preparation starts again. Stopping preparation keeps the original prompt and offers Try again. Browser storage failures keep the in-memory plan and offer Retry saving. Sharing and live AI are not implemented.

The left pane edits summary, pages, features, and clarification answers. The right pane supports example commands such as `Add a wishlist page`, `Add product reviews`, `Remove customer account`, `Simplify for MVP`, and `Change the name to My Store`. Unsupported messages return guidance without changing the plan. Mobile has separate Details and Chat view controls.

## Future Gemini adapter

Implement `PlanProvider.generate` and `PlanProvider.revise` in a new provider, then inject that provider into the session hook. Call a server route for Gemini; never place an API key in client code. Validate structured responses against `ApplicationPlan`, support abort/error handling, and remove the artificial demo delay in the real provider. Keep the demo provider available explicitly for previews/tests. Remote persistence is a separate async migration from the current synchronous local store.

Manual creation and templates still use the existing detail editor. View brief opens the normal editor for selected plan outputs. Reopening a planning draft from the library restores the planning workspace.
