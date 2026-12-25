import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";
import { pagesStatiques } from "./scripts/pages";
import react from "@vitejs/plugin-react";

// The preview answers with the headers of the real site: a forbidden address shows here first.
const vercel = JSON.parse(readFileSync(new URL("./vercel.json", import.meta.url), "utf8"));
const headers = Object.fromEntries(vercel.headers[0].headers.map((h: { key: string; value: string }) => [h.key, h.value]));

export default defineConfig({
  plugins: [react(), pagesStatiques()],
  preview: { headers },
  build: { chunkSizeWarningLimit: 1100 },
  test: {
    environment: "jsdom",
  },
});
