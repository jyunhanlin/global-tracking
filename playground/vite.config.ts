import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import vue from "@vitejs/plugin-vue";
import path from "node:path";

export default defineConfig({
  // The React page (index.html) and the Vue page (vue.html).
  plugins: [react(), vue()],
  resolve: {
    // Exact-match regexes: a plain "global-tracking" key would also catch
    // "global-tracking/react" as a prefix.
    alias: [
      {
        find: /^global-tracking\/react$/,
        replacement: path.resolve(__dirname, "../dist/react/index.js"),
      },
      {
        find: /^global-tracking\/vue$/,
        replacement: path.resolve(__dirname, "../dist/vue/index.js"),
      },
      {
        find: /^global-tracking$/,
        replacement: path.resolve(__dirname, "../dist/index.js"),
      },
    ],
  },
  build: {
    rolldownOptions: {
      input: {
        react: path.resolve(__dirname, "index.html"),
        vue: path.resolve(__dirname, "vue.html"),
      },
    },
  },
});
