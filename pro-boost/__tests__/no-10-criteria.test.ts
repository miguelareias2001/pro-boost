/**
 * Grep-guard: marketing/UI copy must never say "10 criteria".
 * The engine evaluates CRITERIA_COUNT (=12) criteria. All copy is bound to
 * CRITERIA_COUNT from lib/workflow/shared-templates.ts so it cannot drift.
 *
 * This test fails if any hardcoded "10 ... criter" (or PT "10 ... critér")
 * string re-appears in app/. Run via: pnpm test
 */
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { CRITERIA_COUNT } from "../lib/workflow/shared-templates"

const ROOT = join(process.cwd(), "app")

// Matches "10 criteria", "10 key criteria", "10 critérios", "across 10 ... criter"
// but NOT a literal "12" or the CRITERIA_COUNT-bound template strings.
const FORBIDDEN = /10\s+(?:key\s+|main\s+)?(?:crit(?:er|ér))/i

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
for (const file of walk(ROOT)) {
  const text = readFileSync(file, "utf8")
  // Skip lines that bind to CRITERIA_COUNT (template literal usage is fine).
  const lines = text.split("\n")
  lines.forEach((line, i) => {
    if (FORBIDDEN.test(line)) hits.push(`${relative(process.cwd(), file)}:${i + 1}: ${line.trim()}`)
  })
}

if (CRITERIA_COUNT !== 12) {
  console.error(`✗ CRITERIA_COUNT is ${CRITERIA_COUNT}, expected 12`)
  process.exit(1)
}

if (hits.length) {
  console.error(`✗ Found ${hits.length} hardcoded "10 criteria" reference(s):\n` + hits.join("\n"))
  console.error('\nFix: bind copy to CRITERIA_COUNT from "@/lib/workflow/shared-templates".')
  process.exit(1)
}

console.log(`✓ No "10 criteria" copy in app/ (CRITERIA_COUNT=${CRITERIA_COUNT})`)
