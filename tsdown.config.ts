import { defineConfig } from 'tsdown'

export default defineConfig({
  // Three public entries: core (global-tracking), React (global-tracking/react)
  // and Vue (global-tracking/vue).
  entry: ['src/index.ts', 'src/react/index.ts', 'src/vue/index.ts'],
  format: ['esm', 'cjs'],
  outDir: 'dist',
  dts: true,
  clean: true,
  // tsdown >=0.21 defaults fixedExtension to true (.mjs/.cjs); keep .js/.d.ts to match package.json exports
  fixedExtension: false,
  treeshake: true,
  target: 'es2020',
})
