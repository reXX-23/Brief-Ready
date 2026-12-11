# Application planning

The plan schema, reducer and split-pane editor are retained for saved planning data.
The synthetic generation/chat provider has been removed. Without a real provider,
generation gives an explicit unavailable message and links to the manual brief editor.
Normal dashboard requests and templates create editable briefs directly.

Planning changes persist through awaited, serialized workspace mutations in TanStack
Query. Neither planning data nor brief data is stored in browser storage. A failed save
retains the in-memory session and offers retry. All provider keys belong on the backend.

To connect a real AI service, implement `PlanProvider` with a backend endpoint, validate
structured responses against `ApplicationPlan`, and support cancellation/error handling.
Workspace authorization and persistence remain in the existing API layer.
