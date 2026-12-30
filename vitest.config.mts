import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["src/**/*.test.ts"],
    setupFiles: ["src/test-setup.ts"],
    // next-auth imports "next/server" without an extension; let Vite resolve it instead of Node's ESM loader.
    server: { deps: { inline: ["next-auth"] } },
  },
});
