import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

const require = createRequire(import.meta.url)
const resolve = (file: string): string => fileURLToPath(new URL(file, import.meta.url))

// Vue tests must run on the production build: it leaves no component data on
// elements and keeps no `el` on static children after a re-render. Vitest would
// load the development build by default, so `vue` is aliased to the prod file.
function vueProject(name: string, pkg: 'vue' | 'vue32', include: string[]) {
  return {
    plugins: [
      vue({
        isProduction: true,
        // Compile with the same version as the runtime, as an app build does.
        compiler: require(`${pkg}/compiler-sfc`),
      }),
    ],
    resolve: {
      alias: [
        {
          find: /^vue$/,
          replacement: resolve(`./node_modules/${pkg}/dist/vue.runtime.esm-browser.prod.js`),
        },
      ],
    },
    test: { name, globals: true, environment: 'jsdom', include },
  }
}

const VUE_TESTS = 'src/vue/**/*.test.ts'

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'default',
          globals: true,
          environment: 'jsdom',
          include: ['src/**/*.test.ts'],
          exclude: [VUE_TESTS],
        },
      },
      vueProject('vue', 'vue', [VUE_TESTS]),
      // The lower end of the peer range, and the string form of the listener record.
      vueProject('vue-3.2', 'vue32', [VUE_TESTS]),
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts'],
      // Entry files only wire createTracker to an adapter.
      exclude: [
        'src/**/*.test.ts',
        'src/**/fixtures/**',
        'src/index.ts',
        'src/react/index.ts',
        'src/vue/index.ts',
      ],
      thresholds: {
        branches: 80,
        functions: 80,
        lines: 80,
        statements: 80,
      },
    },
  },
})
