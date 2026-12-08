import { defineConfig } from "vite-plus"
import preact from "@preact/preset-vite"
import { lingui } from "@lingui/vite-plugin"

// https://vite.dev/config/
export default defineConfig({
  base: "./",
  plugins: [
    preact({ babel: { plugins: ["@lingui/babel-plugin-lingui-macro"] } }),
    lingui(),
  ],
  fmt: { semi: false, printWidth: 80, ignorePatterns: ["src/data/**"] },
  lint: {
    ignorePatterns: ["dist/**", ".wrangler/**"],
    options: { typeAware: true, typeCheck: true },
  },
  test: { include: ["src/**/*.test.ts", "scripts/**/*.test.ts"] },
  staged: { "*": "vp check --no-error-on-unmatched-pattern" },
})
