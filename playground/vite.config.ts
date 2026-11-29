import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Exact-match regexes: a plain "global-tracking" key would also catch
    // "global-tracking/react" as a prefix.
    alias: [
      {
        find: /^global-tracking\/react$/,
        replacement: path.resolve(__dirname, "../dist/react/index.js"),
      },
      {
        find: /^global-tracking$/,
        replacement: path.resolve(__dirname, "../dist/index.js"),
      },
    ],
  },
});
