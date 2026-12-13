**MCP SERVER:** [https://froentnd.vercel.app/api/mcp](https://froentnd.vercel.app/api/mcp)

**[Open BriefReady](https://froentnd.vercel.app/)** · **[Claude](#connect-with-claude)** · **[Gemini CLI](#connect-with-gemini-cli)** · **[ChatGPT](#connect-with-chatgpt)** · **[Claude Code](#connect-with-claude-code)**

Copy the MCP server URL above into your platform's remote MCP settings, then sign in with BriefReady through OAuth.

<p align="center">
  <img src="apps/web/public/Bold%20Orange%20Geometric%20B%20Logo.png" alt="BriefReady orange B logo" width="160" height="160" />
</p>

<h1 align="center">BriefReady</h1>
<p align="center"><strong>Turn project ideas into clear, actionable briefs.</strong></p>
<p align="center">AI assisted project planning for freelancers, designers, developers, and teams.</p>

BriefReady helps you explain what you want to build, organize requirements, and review the scope before work begins. Start with a plain language request for a website, app, design project, or campaign. Refine the draft through chat and editable details, then share a brief your team can work from.

## Features

- Organize briefs and templates in workspaces.
- Develop structured plans with a summary, pages, features, and clarification questions.
- Refine requirements through AI chat and review proposed changes before applying them.
- Edit notes, priorities, statuses, links, and supporting attachments.
- Preview briefs and collaborate through invitations and access permissions.
- Prepare and review briefs inside compatible MCP clients.

Feature availability depends on account access and configuration. The web app connects to the Python backend; mobile planning currently uses a local demo provider.

## How it works

1. **Describe the project.** Choose Website, App, Design, or Campaign and explain your goal, audience, and requirements.
2. **Set up your workspace.** Sign in and complete account and workspace setup as prompted.
3. **Develop the brief.** Review the plan, answer clarification questions, and edit the details.
4. **Refine the scope.** Ask for a focused change in chat. Review the comparison and choose **Apply changes** or **Discard**.
5. **Approve and share.** Check requirements, approve the brief, and use preview and collaboration tools for handoff.

BriefReady produces a project brief. Building and deploying the application described in the brief is a separate step.

## Prompt examples

Include the project type, audience, goal, required features, constraints, and what belongs outside the first release. Use fictional or anonymized information in public examples.

### Starting template

```text
Create a [Website / App / Design / Campaign] brief for [project].
Audience: [who will use it].
Goal: [what the project should achieve].
Must have: [main pages, features, or deliverables].
Constraints: [timeline, budget range, platform, or design preferences].
Outside the first release: [features to leave for later].
Ask about missing information and label assumptions clearly.
```

### Website: local bakery

```text
Create a website brief for a neighborhood bakery serving local customers.
The goal is to help visitors browse the menu and request custom cakes.
Include Home, Menu, Custom Cakes, About, and Contact pages.
Use a warm visual style and a mobile friendly layout.
The first release needs a cake inquiry form; online checkout is for later.
We are targeting a four week launch. Ask what content and photos are missing.
```

### App: freelance project tracker

```text
Plan an app for freelancers managing several client projects.
Include a dashboard, task lists, deadlines, and client notes.
Prioritize a simple first release for individual freelancers.
Leave invoicing and team chat for later.
Suggest the main screens and identify questions before finalizing the scope.
```

### Design: brand identity

```text
Create a design brief for a fictional sustainable clothing brand.
The audience is young adults who prefer simple, durable everyday clothes.
Deliverables: a logo, color palette, typography, and social templates.
The direction should feel calm and practical. Packaging is outside scope.
List the decisions and reference material needed before design begins.
```

### Campaign: product launch

```text
Create a campaign brief for a fictional productivity app launch.
The audience is independent creators. The goal is beta signups.
Include a landing page message, an email sequence, and social post concepts.
Plan for two weeks. Treat budget and signup targets as open questions
until I provide them.
```

### Follow up prompts

```text
Simplify this brief for an MVP and move optional features to a later phase.
Add a wishlist page and explain its purpose.
What requirements are unclear before a developer can estimate this?
Rewrite the project summary in plain language for a client.
Keep the current scope and add acceptance criteria for the inquiry form.
```

Review generated content for accuracy, feasibility, and scope before approval.

## MCP integration

The web app exposes an OAuth authenticated MCP endpoint at `/api/mcp`. Compatible clients can list accessible workspaces and briefs, read a brief, and prepare or update supported details.

**Server URL:** [https://froentnd.vercel.app/api/mcp](https://froentnd.vercel.app/api/mcp)

Copy this complete URL into your platform's remote MCP server field. Authenticate with BriefReady through OAuth. The endpoint is intended for MCP clients; opening it in a browser does not connect an account.

### Choose your platform

These clients provide remote MCP connection options. Follow each client's authentication prompts; availability, workspace permissions, and interactive editor support vary. The instructions below are setup guidance, not a claim that every client has been tested with this deployment.

| Platform    | Open the platform                       | Connection guide                                                                                                         |
| ----------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Claude      | [Claude](https://claude.ai/)            | [Custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) |
| Gemini CLI  | [Gemini CLI](https://geminicli.com/)    | [MCP servers and OAuth](https://geminicli.com/docs/tools/mcp-server/)                                                    |
| ChatGPT     | [ChatGPT](https://chatgpt.com/)         | [Connect a custom MCP server](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)     |
| Claude Code | [Claude Code](https://code.claude.com/) | [Remote MCP connections](https://code.claude.com/docs/en/mcp)                                                            |

### Connect with Claude

1. Open **Customize → Connectors** in Claude.
2. Choose **+ Add → Add custom connector**.
3. Paste `https://froentnd.vercel.app/api/mcp` and continue.
4. Confirm the connector name is **BriefReady** and use **OAuth** sign in. Follow the prompts to add and connect it.
5. Sign in to BriefReady and review the requested permissions.
6. Enable BriefReady in your conversation's connectors menu and try the example below.

Team and Enterprise workspaces may require an owner to add the connector first. Claude remote connectors need a publicly reachable HTTPS server; a localhost address cannot be used directly. See the [Claude setup guide](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).

### Connect with Gemini CLI

After installing Gemini CLI, add the remote HTTP server:

```sh
gemini mcp add --transport http briefready https://froentnd.vercel.app/api/mcp
```

Start Gemini CLI, use `/mcp` to inspect the connection, then run `/mcp auth briefready` and follow the OAuth authentication prompts. This example is for **Gemini CLI**. See the [Gemini CLI MCP guide](https://geminicli.com/docs/tools/mcp-server/) for configuration and authentication details.

### Connect with ChatGPT

Where custom MCP connections are enabled for your account or workspace, open **Plugins**, choose **+ → Add custom MCP server**, and enter `https://froentnd.vercel.app/api/mcp`. Select OAuth authentication, complete BriefReady sign in, and enable the connection for your conversation. Follow the [ChatGPT connection guide](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) for current availability and workspace permissions.

### Connect with Claude Code

```sh
claude mcp add --transport http briefready https://froentnd.vercel.app/api/mcp
```

Open Claude Code and use `/mcp` to check the server and complete OAuth authentication. See the [Claude Code MCP guide](https://code.claude.com/docs/en/mcp).

### Other MCP clients

In a client that supports remote Streamable HTTP MCP and OAuth, add a server named **BriefReady** with the URL `https://froentnd.vercel.app/api/mcp`, then follow its sign in flow. Use text draft review when the client does not support interactive MCP Apps.

Never paste AI provider keys, Supabase admin credentials, or session tokens into the server URL or conversation.

### Try your first prompt

After connecting and authenticating, ask:

```text
Prepare a BriefReady brief for a mobile habit tracker for students.
Include daily check ins, reminders, and a weekly progress view.
Show me the editable draft for review before saving it.
```

The integration reads `get_brief_rules` before drafting or writing. `prepare_brief` displays an **unsaved** interactive draft; use **Save to BriefReady** to create the saved brief. Existing briefs can be reviewed and saved with **Save changes**. Clients without an interactive editor should present a text draft and obtain approval before saving through write tools.

## Architecture

| Path                               | Purpose                                                           |
| ---------------------------------- | ----------------------------------------------------------------- |
| `apps/web`                         | Next.js and React app, server routes, and MCP integration         |
| `apps/backend`                     | FastAPI API for authentication, workspaces, planning, and sharing |
| `apps/backend/supabase/migrations` | Database schema and access policy migrations                      |
| `apps/mobile`                      | Expo and React Native app with local demo planning                |
| `packages/core`                    | Shared TypeScript types, templates, and planning utilities        |
| `packages/ui`                      | Shared React UI components                                        |
| `packages/eslint-config`           | Shared lint configuration                                         |
| `packages/typescript-config`       | Shared TypeScript configuration                                   |

The web flow is: browser → Next.js server routes → FastAPI → Supabase and configured AI providers. Supabase supplies authentication, database, and file storage. AI planning runs in the backend with Groq and optional Adaption configuration. Planning jobs also use a local SQLite database.

## Run locally

### Requirements

- Node.js 24 or newer.
- pnpm 11.25.0, pinned in the root `package.json`.
- Python 3.10 or newer and `pip`.
- A Supabase project for the connected web workflow.
- A backend AI provider key for live planning.

### Install dependencies

From the repository root:

```sh
pnpm install
```

### Configure the environment

Create `apps/web/.env` and `apps/backend/.env` using their `.env.example` files as references. Enter your own values locally and keep these files out of Git.

| Variable                                  | Location | Purpose                                                               |
| ----------------------------------------- | -------- | --------------------------------------------------------------------- |
| `BACKEND_API_URL`                         | Web      | Backend origin; locally `http://127.0.0.1:8000`                       |
| `BRIEFREADY_SITE_URL`                     | Web      | Public HTTPS origin for canonical URLs, sharing metadata, and sitemap |
| `BRIEFREADY_APP_URL`                      | Backend  | Web origin for redirects and integration URLs                         |
| `BRIEFREADY_SUPABASE_URL`                 | Backend  | Your Supabase project URL                                             |
| `BRIEFREADY_SUPABASE_KEY`                 | Backend  | Supabase publishable or anonymous key                                 |
| `BRIEFREADY_SUPABASE_ADMIN_KEY`           | Backend  | Server only admin credential for administrative features              |
| `GROQ_API_KEY_1`                          | Backend  | Primary Groq key; `GROQ_API_KEY` is also accepted                     |
| `GROQ_API_KEY_2` through `GROQ_API_KEY_5` | Backend  | Optional additional Groq key slots                                    |
| `ADAPTION_API_KEY`                        | Backend  | Optional alternative AI provider key                                  |
| `BRIEFREADY_ENVIRONMENT`                  | Backend  | `development`, `test`, or `production`                                |
| `BRIEFREADY_CORS_ORIGINS`                 | Backend  | Allowed browser origins as a JSON array                               |

Apply the SQL migrations in `apps/backend/supabase/migrations` in filename order. Configure Supabase email sign in and redirect URLs for your web origin. A sign in email template is in `apps/backend/supabase/templates`.

### Start the backend

In a terminal at `apps/backend`:

```sh
python -m venv .venv
```

Activate the virtual environment:

```powershell
# Windows PowerShell
.\.venv\Scripts\Activate.ps1
```

```sh
# macOS / Linux
source .venv/bin/activate
```

Then install and start:

```sh
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

API documentation: `http://127.0.0.1:8000/docs`. The `/api/v1/health` endpoint checks process liveness only; it does not verify database or provider connectivity.

### Start the web app

In a second terminal, from the repository root:

```sh
pnpm --filter web dev
```

Open `http://localhost:3000`. The script also builds the MCP editor asset. Run the Python backend separately; JavaScript workspace scripts do not start it.

### Optional: mobile demo

```sh
pnpm --filter mobile start
```

Use Expo for your target device or simulator. Mobile planning uses demo responses rather than the live web planning backend.

## Development checks

From the repository root:

```sh
pnpm --filter web lint
pnpm --filter web check-types
pnpm --filter web build
```

For browser tests, install Chromium once and run:

```sh
pnpm --filter web exec playwright install chromium
pnpm --filter web test:auth
```

This suite starts a mock backend and a separate web test server. Tests under `tests/live` use a separate configuration and require a configured environment.

For backend tests, use the activated virtual environment in `apps/backend`:

```sh
python -m pip install "pytest>=8.3,<10.0"
python -m pytest
```

## Secrets and privacy

Keep AI keys, Supabase admin credentials, passwords, access tokens, and private project information out of documentation, screenshots, prompts, logs, and Git commits. Public examples should contain variable names and fictional data only.

- Store local credentials in ignored `.env` files and deployment credentials in your hosting platform's secret settings.
- Keep provider keys and Supabase admin keys on the backend. Never expose them through `NEXT_PUBLIC_*` variables or mobile bundles.
- Share sanitized `.env.example` templates containing empty values or obvious placeholders only.
- Review staged changes before pushing; ignore rules do not remove credentials already committed to Git.
- If a credential is exposed, revoke or rotate it and address its presence in repository history.
- Use `BRIEFREADY_ENVIRONMENT=production` for deployment and keep authentication test modes disabled.

The web server uses HTTP only session cookies, with secure cookies in production. Backend validation errors omit submitted input values. Backend services and database policies check workspace and brief access. These controls require correct deployment and Supabase configuration.

AI planning may send brief text and supported attachment content to configured providers. Include only information you are authorized to share with those services.

## Website metadata and branding

The supplied orange B logo is used in this README, browser icons, and social sharing metadata. The homepage includes a descriptive title, summary, and structured data. Private application routes default to `noindex`.

Set `BRIEFREADY_SITE_URL` in the web deployment environment to your public HTTPS origin, without a path, query, or credentials. Canonical URLs and the sitemap use this origin. Without it, the sitemap stays empty rather than advertising a placeholder domain. Rebuild or redeploy after changing it.

Crawler directives do not replace authentication or workspace permissions. Metadata uses the [Next.js Metadata API](https://nextjs.org/docs/app/getting-started/metadata-and-og-images).
