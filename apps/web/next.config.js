import process from "node:process";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep isolated auth tests separate from an already running development server.
  distDir: process.env.BRIEFREADY_AUTH_TEST === "1" ? ".next-auth-tests" : ".next",
};

export default nextConfig;
