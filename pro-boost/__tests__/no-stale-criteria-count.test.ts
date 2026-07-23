/**
 * Grep-guard: marketing/UI copy must never hardcode a stale criteria count.
 * The engine evaluates CRITERIA_COUNT (=8) criteria. All copy is bound to
 * CRITERIA_COUNT from lib/workflow/shared-templates.ts so it cannot drift.
 *
 * This test fails if any hardcoded "10/12 ... criter" (or PT "critér")
 * string re-appears in app/, components/ or lib/. Run via: pnpm test
 */
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { CRITERIA_COUNT } from "../lib/workflow/shared-templates"

// components/ and lib/ carry user-facing copy too (quick-check.tsx, email.ts) — a stale
// count there is just as visible as one in app/.
const ROOTS = ["app", "components", "lib"].map((dir) => join(process.cwd(), dir))

// Matches stale counts: "10 criteria", "12 key criteria", "12 critérios", etc.
// but NOT the CRITERIA_COUNT-bound template strings.
const FORBIDDEN = /(?:10|12)\s+(?:key\s+|main\s+)?(?:crit(?:er|ér))/i

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      walk(full, out)
    } else if (/\.(ts|tsx)$/.test(entry)) {
      out.push(full)
    }
  }
  return out
}

const hits: string[] = []
for (const file of ROOTS.flatMap((root) => walk(root))) {
  const text = readFileSync(file, "utf8")
  // Skip lines that bind to CRITERIA_COUNT (template literal usage is fine).
  const lines = text.split("\n")
  lines.forEach((line, i) => {
    if (FORBIDDEN.test(line)) hits.push(`${relative(process.cwd(), file)}:${i + 1}: ${line.trim()}`)
  })
}

if (CRITERIA_COUNT !== 8) {
  console.error(`✗ CRITERIA_COUNT is ${CRITERIA_COUNT}, expected 8`)
  process.exit(1)
}

if (hits.length) {
  console.error(`✗ Found ${hits.length} hardcoded stale criteria-count reference(s):\n` + hits.join("\n"))
  console.error('\nFix: bind copy to CRITERIA_COUNT from "@/lib/workflow/shared-templates".')
  process.exit(1)
}

console.log(`✓ No stale criteria-count copy in app/, components/ or lib/ (CRITERIA_COUNT=${CRITERIA_COUNT})`)
