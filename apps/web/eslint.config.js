import { nextJsConfig } from "@repo/eslint-config/next-js";

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...nextJsConfig,
  { ignores: [".verification/**", ".next-auth-tests/**", "test-results/**", "playwright-report/**"] },
  {
    // Explicit live tests use runtime environment variables, outside Turbo's task cache.
    files: ["tests/live/**/*.ts"],
    rules: { "turbo/no-undeclared-env-vars": "off" },
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: { parserOptions: { babelOptions: { presets: [], parserOpts: { plugins: ["typescript", "jsx"] } } } },
    // TypeScript syntax is checked by tsc; Babel's unused-vars rule cannot track type references.
    rules: { "no-undef": "off", "no-unused-vars": "off" },
  },
];
