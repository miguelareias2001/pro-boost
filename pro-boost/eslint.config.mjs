import { FlatCompat } from "@eslint/eslintrc"
import path from "path"
import { fileURLToPath } from "url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const compat = new FlatCompat({
  baseDirectory: __dirname,
})

const eslintConfig = [
  ...compat.extends("next/core-web-vitals"),
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "yes/**",
      ".hermes/**",
      "docs/**",
    ],
  },
  {
    // Not React components/hooks — "useCredit" etc. are plain async functions,
    // not React Hooks, so react-hooks/rules-of-hooks false-positives on the "use" prefix.
    files: ["lib/**/*.ts", "app/api/**/*.ts", "__tests__/**/*.ts"],
    rules: {
      "react-hooks/rules-of-hooks": "off",
    },
  },
  {
    // Style-only rule — apostrophes/quotes in copy text aren't a correctness issue.
    rules: {
      "react/no-unescaped-entities": "off",
    },
  },
]

export default eslintConfig
