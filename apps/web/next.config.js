import process from "node:process";
import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Dependencies and shared packages live at the pnpm workspace root.
  turbopack: { root: fileURLToPath(new URL("../../", import.meta.url)) },
  // Keep isolated auth tests separate from an already running development server.
  distDir:
    process.env.BRIEFREADY_AUTH_TEST === "1" ? ".next-auth-tests" : ".next",
  outputFileTracingIncludes: { "/api/mcp": ["./public/mcp/brief-editor.html"] },
};

export default nextConfig;
