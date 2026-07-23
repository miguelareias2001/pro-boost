import type { Metadata } from "next"
import { CRITERIA_COUNT } from "@/lib/workflow/shared-templates"

// High-intent SEO page — strong, keyword-rich metadata. Sibling server layout
// so metadata works even though the page itself may be a client component.
export const metadata: Metadata = {
  title: `Resume Scoring — How Pro Boost Rates Your Resume (${CRITERIA_COUNT} Criteria)`,
  description:
    `Pro Boost scores your resume across ${CRITERIA_COUNT} weighted criteria: keyword alignment, ATS parsing, quantified achievements, skills evidence and more. Get an instant AI score and an ATS-optimized rewrite.`,
  alternates: { canonical: "/resume-scoring" },
  openGraph: {
    title: `Resume Scoring — How Pro Boost Rates Your Resume (${CRITERIA_COUNT} Criteria)`,
    description:
      `${CRITERIA_COUNT} weighted criteria, instant AI score, ATS-optimized rewrite. EU-hosted, GDPR-compliant.`,
    url: "/resume-scoring",
  },
}

export default function ResumeScoringLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
