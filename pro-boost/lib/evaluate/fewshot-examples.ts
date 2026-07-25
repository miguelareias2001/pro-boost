/**
 * Few-Shot Examples for Resume Evaluation
 *
 * Research shows CoT with examples = 61.61% accuracy improvement
 * Target: RMSE improves ≥15%
 */

import type { EnhancedEvaluateResumeResponse } from "@/lib/types"

export interface FewShotExample {
  name: string
  overallScore: number
  atsScore: number
  readinessLevel: "not-ready" | "needs-work" | "good" | "excellent"
  criteria: Array<{
    id: string
    score: number
    feedback: string
  }>
  summary: string
  resumeExcerpt: string
  hiringDecision: "advance" | "review" | "reject"
}

export const FEWSHOT_EXAMPLES: Record<string, FewShotExample> = {
  excellent: {
    name: "Excellent Resume (85+)",
    overallScore: 88,
    atsScore: 92,
    readinessLevel: "excellent",
    hiringDecision: "advance",
    resumeExcerpt: `JOHN ANDERSON
Senior Software Engineer
john.anderson@email.com | (555) 123-4567

PROFESSIONAL SUMMARY
Results-driven Senior Software Engineer with 8+ years of experience building scalable distributed systems. Led migration of monolith to microservices reducing latency by 67%. Expert in Python, Go, and cloud architecture.

EXPERIENCE
TechCorp Inc. | Senior Software Engineer | 2020 - Present
• Architected real-time data pipeline processing 10M+ events/day using Apache Kafka and Redis
• Reduced API response time from 450ms to 120ms by implementing caching and query optimization
• Led team of 5 engineers in redesigning auth service, serving 100K+ concurrent users
• Implemented CI/CD pipeline reducing deployment time from 2 hours to 15 minutes

InnovateLabs | Software Engineer | 2017 - 2020
• Built microservice handling 50K requests/second with 99.9% uptime
• Developed ML model training pipeline reducing experiment time by 40%
• Introduced automated testing increasing coverage from 30% to 85%

EDUCATION
MS Computer Science, Stanford University | 2017
BS Computer Science, UC Berkeley | 2015

SKILLS
Languages: Python, Go, TypeScript, SQL
Cloud: AWS, GCP, Kubernetes, Docker
Data: Kafka, Redis, PostgreSQL, MongoDB`,
    criteria: [
      {
        id: "keyword_alignment",
        score: 9,
        feedback: "Excellent use of specific technical keywords (Apache Kafka, Redis, CI/CD, microservices) in achievement context. Keywords naturally integrated into quantified accomplishments.",
      },
      {
        id: "skills_evidence",
        score: 9,
        feedback: "Every skill backed by concrete achievement. Strong balance of technical (Python, Go, cloud) and soft skills (team leadership). AI literacy evident through tool usage.",
      },
      {
        id: "quantification_metrics",
        score: 10,
        feedback: "Outstanding quantification: 10M+ events/day, 67% latency reduction, 450ms→120ms, 100K+ users, 5 engineers led. Every achievement has context, baseline, and result.",
      },
      {
        id: "ats_parsing",
        score: 9,
        feedback: "Clean single-column format. Standard section headings. Web-safe fonts implied. Contact info in body. Strong ATS compatibility.",
      },
    ],
    summary: "Exceptional resume with strong quantifiable achievements across all roles. Clear progression, excellent ATS formatting, and compelling evidence of impact.",
  },

  good: {
    name: "Good Resume (70-84)",
    overallScore: 76,
    atsScore: 78,
    readinessLevel: "good",
    hiringDecision: "advance",
    resumeExcerpt: `SARAH CHEN
Product Manager
sarah.chen@email.com | (555) 987-6543

SUMMARY
Product Manager with 5 years of experience in SaaS products. Launched 3 products serving 50K+ users. Skilled in agile, user research, and cross-functional leadership.

EXPERIENCE
CloudFlow | Product Manager | 2021 - Present
• Launched mobile app with 25K downloads in first quarter
• Worked with engineering team to improve app performance
• Conducted user research and created product roadmaps
• Collaborated with design team on new features

DataSync | Associate PM | 2019 - 2021
• Supported launch of analytics dashboard used by 500+ customers
• Gathered requirements from stakeholders
• Created user stories and managed backlog

EDUCATION
MBA, Marketing, UCLA | 2019
BA Business, USC | 2017

SKILLS
Product Management, Agile, Jira, Figma, SQL, Data Analysis`,
    criteria: [
      {
        id: "keyword_alignment",
        score: 7,
        feedback: "Relevant keywords present (SaaS, agile, user research, roadmaps) but could be more specific to product management domain. Missing metrics-focused keywords.",
      },
      {
        id: "skills_evidence",
        score: 7,
        feedback: "Skills demonstrated through experience but lacking depth in technical tool proficiency. Good soft skills evidence through collaboration mentions.",
      },
      {
        id: "quantification_metrics",
        score: 6,
        feedback: "Some quantification (25K downloads, 500+ customers) but many bullets lack numbers. Missing context for achievements (e.g., growth rate, time period).",
      },
      {
        id: "ats_parsing",
        score: 8,
        feedback: "Clean, simple format. Standard headings. Good ATS parsing expected. Contact information properly placed.",
      },
    ],
    summary: "Solid resume with clear experience progression. Good foundation but would benefit from more quantified achievements and deeper technical detail.",
  },

  needs_work: {
    name: "Needs Work Resume (55-69)",
    overallScore: 62,
    atsScore: 58,
    readinessLevel: "needs-work",
    hiringDecision: "review",
    resumeExcerpt: `MICHAEL BROWN
Developer
mike.brown@email.com

OBJECTIVE
Looking for a challenging position to grow my skills

WORK EXPERIENCE
Various Companies | Developer | 2019 - Present
I worked on different projects using various technologies
Responsible for fixing bugs and adding features
Helped team with code reviews
Sometimes helped with deployment

EDUCATION
Bachelor Degree in Computer Science
Graduated in 2019

SKILLS
Programming, Web Development, Databases
Good communication and teamwork skills`,
    criteria: [
      {
        id: "keyword_alignment",
        score: 4,
        feedback: "Generic keywords (programming, web development) lack specificity. No framework, language, or domain-specific terminology. Missing industry-standard terms.",
      },
      {
        id: "skills_evidence",
        score: 3,
        feedback: "Skills listed but not evidenced through achievements. No demonstration of proficiency level or project outcomes. Claims not substantiated.",
      },
      {
        id: "quantification_metrics",
        score: 2,
        feedback: "Zero quantification. No metrics, no scope, no impact. Achievements described in vague terms (different projects, various technologies).",
      },
      {
        id: "ats_parsing",
        score: 5,
        feedback: "Basic format but non-standard headings may confuse ATS. Missing clear section delineation. Education entry lacks key details.",
      },
    ],
    summary: "Resume lacks specificity and evidence. Generic descriptions without quantification or technical detail. Significant improvement needed in content quality.",
  },

  poor: {
    name: "Poor Resume (<55)",
    overallScore: 38,
    atsScore: 35,
    readinessLevel: "not-ready",
    hiringDecision: "reject",
    resumeExcerpt: `YOUR NAME
phone number

About Me
I am a hard worker who learns fast. I need a job.

History
- Worked at some places
- Did things with computers
- I am responsible

Education
School degree

Info
I have skills and am available for work`,
    criteria: [
      {
        id: "keyword_alignment",
        score: 1,
        feedback: "No relevant keywords. Placeholder content (your name, some places, things with computers). Zero SEO value for ATS systems.",
      },
      {
        id: "skills_evidence",
        score: 1,
        feedback: "No actual skills listed. Generic claims (hard worker, learns fast) without evidence. No technical or professional competencies demonstrated.",
      },
      {
        id: "quantification_metrics",
        score: 0,
        feedback: "Complete absence of quantification. No achievements, no scope, no metrics. Content is placeholder text without professional substance.",
      },
      {
        id: "ats_parsing",
        score: 2,
        feedback: "Non-standard format throughout. Placeholder headers (About Me, History, Info). ATS parsing will fail to extract meaningful information.",
      },
    ],
    summary: "Resume contains placeholder content with no professional value. Requires complete rewrite with specific experience, skills, and quantified achievements.",
  },
}

export function buildFewShotPrompt(
  language: "pt" | "en" | "es" | "fr" | "de" | "it"
): string {
  // For English: include full calibration examples (resume excerpt + scoring)
  // For other languages: include scoring calibration only (no resume text to avoid language conflicts)
  const isEnglish = language === "en"

  if (isEnglish) {
    const excellent = FEWSHOT_EXAMPLES.excellent
    const needsWork = FEWSHOT_EXAMPLES.needs_work

    return `
CALIBRATION EXAMPLES — use these to anchor your scoring scale:

EXAMPLE 1: "${excellent.name}" — Overall: ${excellent.overallScore}/100
Resume excerpt:
"""
${excellent.resumeExcerpt.slice(0, 600)}
"""
Key scores: ${excellent.criteria.map((c) => `${c.id}=${c.score}/10`).join(", ")}
Summary: ${excellent.summary}

EXAMPLE 2: "${needsWork.name}" — Overall: ${needsWork.overallScore}/100
Resume excerpt:
"""
${needsWork.resumeExcerpt.slice(0, 400)}
"""
Key scores: ${needsWork.criteria.map((c) => `${c.id}=${c.score}/10`).join(", ")}
Summary: ${needsWork.summary}

Use these anchors: quantified achievements with specific numbers = 8-10/10 per criterion. Vague duty language with no metrics = 2-5/10.
`
  }

  // Non-English: scoring calibration only (no resume text that could conflict with target language)
  return `
SCORING CALIBRATION (anchor your scoring to this scale):
- 9-10/10: Outstanding. Every bullet quantified with specific metrics. Strong action verbs. Perfect formatting. All keywords present.
- 7-8/10: Good. Most bullets quantified. Some action verbs. Clean format. Most keywords present.
- 5-6/10: Adequate. Some quantification. Mix of action/duty language. Acceptable format. Partial keyword match.
- 3-4/10: Weak. Minimal quantification. Mostly duty language. Formatting issues. Few keywords.
- 0-2/10: Poor. No quantification. Only duty language. Poor format. No relevant keywords.

KEY BENCHMARKS:
- A resume where EVERY achievement has a number/percentage should score quantification_metrics ≥ 8.
- A resume using "Responsible for", "Worked on", "Helped with" should score achievement_language ≤ 5.
- A single-column resume with standard headings should score ats_parsing ≥ 7.
- A resume missing industry-specific terminology should score keyword_alignment ≤ 5.
`
}
