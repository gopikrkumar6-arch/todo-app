import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Signing in or out loads a fresh page on purpose, so no cached tasks carry over between users.
    rules: { "@next/next/no-location-assign-relative-destination": "off" },
  },
  globalIgnores([".next/**", "next-env.d.ts", "drizzle/**", "test-results/**", "playwright-report/**"]),
]);
