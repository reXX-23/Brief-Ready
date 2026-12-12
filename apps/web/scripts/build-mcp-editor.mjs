import { build } from "esbuild";
import { Buffer } from "node:buffer";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const result = await build({
  absWorkingDir: root,
  entryPoints: ["features/mcp/editor/mcp-editor-entry.tsx"],
  bundle: true,
  minify: true,
  platform: "browser",
  format: "iife",
  target: ["es2022"],
  jsx: "automatic",
  write: false,
  outdir: "public/mcp",
  define: { "process.env.NODE_ENV": '"production"' },
  loader: { ".woff2": "dataurl", ".woff": "dataurl" },
  legalComments: "inline",
});
const javascript = result.outputFiles.find((file) =>
  file.path.endsWith(".js"),
)?.text;
const css = result.outputFiles.find((file) => file.path.endsWith(".css"))?.text;
if (!javascript || !css)
  throw new Error("The MCP editor bundle is incomplete.");
const fontLicense = await readFile(
  path.join(root, "node_modules/@fontsource-variable/geist/LICENSE"),
  "utf8",
);
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BriefReady · Review your brief</title><!-- ${fontLicense.replace(/--/g, "—")} --><style>html,body{margin:0;padding:0;background:transparent}body{min-width:280px}${css.replace(/<\/style/gi, "<\\/style")}</style></head><body><div id="briefready-editor"></div><script>${javascript.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
await mkdir(path.join(root, "public/mcp"), { recursive: true });
await writeFile(path.join(root, "public/mcp/brief-editor.html"), html);
console.log(
  `Built BriefReady MCP editor (${Math.round(Buffer.byteLength(html) / 1024)} KB, including Geist).`,
);
