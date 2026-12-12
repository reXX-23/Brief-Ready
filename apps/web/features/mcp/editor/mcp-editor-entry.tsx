import { App } from "@modelcontextprotocol/ext-apps";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { z } from "zod";
import "./dazzed.css";
import {
  createBriefInput,
  savedBriefOutput,
  workspaceListOutput,
  type ReviewSession,
  type SavedBrief,
} from "../brief-contracts";
import { BriefReviewEditor } from "./brief-review-editor";

const sessionSchema = z.object({
  kind: z.enum(["draft", "saved"]),
  draft: createBriefInput.extend({ workspace_id: z.string() }),
  workspaces: workspaceListOutput.shape.workspaces,
  saved: savedBriefOutput.optional(),
  can_edit: z.boolean(),
  attachment_names: z.record(z.string(), z.array(z.string())),
});

function EmbeddedBriefEditor() {
  const appRef = useRef<App | null>(null);
  const [session, setSession] = useState<ReviewSession | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (window.parent === window) return;
    const app = new App({ name: "BriefReady brief editor", version: "1.0.0" });
    appRef.current = app;
    app.ontoolresult = (result) => {
      const parsed = sessionSchema.safeParse(result.structuredContent);
      if (parsed.success) {
        setSession(parsed.data);
        setError("");
      } else if (result.isError)
        setError(
          result.content
            ?.filter((item) => item.type === "text")
            .map((item) => item.text)
            .join("\n") || "This brief could not be opened.",
        );
    };
    app.onhostcontextchanged = (context) => {
      if (context.theme) document.documentElement.dataset.theme = context.theme;
    };
    void app
      .connect()
      .then(() => {
        document.documentElement.dataset.theme =
          app.getHostContext()?.theme ?? "light";
      })
      .catch(() =>
        setError(
          "The chat connection could not be opened. Reconnect BriefReady and open the editor again.",
        ),
      );
    return () => {
      appRef.current = null;
      void app.close();
    };
  }, []);

  async function callTool(name: string, args: Record<string, unknown>) {
    const app = appRef.current;
    if (!app)
      throw new Error(
        "Open this editor through your connected BriefReady chat.",
      );
    const result = await app.callServerTool({ name, arguments: args });
    if (result.isError)
      throw new Error(
        result.content
          ?.filter((item) => item.type === "text")
          .map((item) => item.text)
          .join("\n") || "BriefReady could not complete the request.",
      );
    return result;
  }
  async function saveTool(
    name: string,
    args: Record<string, unknown>,
  ): Promise<SavedBrief> {
    const result = await callTool(name, args);
    const parsed = savedBriefOutput.safeParse(result.structuredContent);
    if (!parsed.success)
      throw new Error(
        "The save response could not be confirmed. Please retry without changing the draft.",
      );
    return parsed.data;
  }

  if (!session)
    return (
      <main className="br-editor">
        <div className="br-brand">
          <span className="br-brand-mark">b.</span>BriefReady
        </div>
        <h1>Your brief, ready to shape.</h1>
        <p role={error ? "alert" : "status"}>
          {error ||
            "Open a draft or saved brief through your BriefReady chat connection to start reviewing it."}
        </p>
      </main>
    );
  return (
    <BriefReviewEditor
      key={session.draft.idempotency_key}
      session={session}
      onCreate={(draft) => saveTool("create_brief", draft)}
      onUpdate={(update) => saveTool("update_brief", update)}
      onReload={async (id) => {
        const result = await callTool("open_brief_editor", { brief_id: id });
        return sessionSchema.parse(result.structuredContent);
      }}
      onOpenLink={async (url) => {
        if (!/^https?:\/\//.test(url))
          throw new Error("This link is unavailable.");
        const result = await appRef.current?.openLink({ url });
        if (result?.isError)
          throw new Error(
            "Your chat could not open this link. Open the brief from your BriefReady dashboard.",
          );
      }}
    />
  );
}

const root = document.getElementById("briefready-editor");
if (root) createRoot(root).render(<EmbeddedBriefEditor />);
