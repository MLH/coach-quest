import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/** `apps/api` holds the profiles; the web build ships none of them. */
const apiProxy =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.VITE_API_PROXY ??
  "http://127.0.0.1:4000";

export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": apiProxy } },
});
