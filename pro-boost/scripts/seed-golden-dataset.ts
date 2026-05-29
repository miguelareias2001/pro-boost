/**
 * Seed script for Golden Dataset
 *
 * Run: npx tsx scripts/seed-golden-dataset.ts
 */

import { goldenDataset } from "@/lib/evaluate/golden-dataset"
import type { GoldenDatasetEntry } from "@/lib/evaluate/golden-dataset"

const seedData: GoldenDatasetEntry[] = [
  {
    id: "gd-001",
    stratum: "standard_en",
    language: "en",
    targetRole: "Software Engineer",
    seniority: "mid",
    resumeText: `JOHN ANDERSON
Senior Software Engineer
john.anderson@email.com | (555) 123-4567 | linkedin.com/in/johnderson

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
    overallScore: 88,
    criteria: [
      { id: "keyword_alignment", score: 9, rationale: "Excellent keyword usage in achievement context" },
      { id: "skills_evidence", score: 9, rationale: "Every skill backed by quantifiable achievement" },
      { id: "quantification_metrics", score: 10, rationale: "Outstanding quantification throughout" },
      { id: "ats_parsing", score: 9, rationale: "Clean single-column format" },
      { id: "format_readability", score: 8, rationale: "Clear structure, good hierarchy" },
      { id: "achievement_language", score: 9, rationale: "Strong action verbs, results-focused" },
      { id: "role_relevance", score: 8, rationale: "Highly relevant to target role" },
      { id: "professional_brand", score: 7, rationale: "Clear but could be more distinctive" },
      { id: "education_credentials", score: 8, rationale: "Strong credentials well presented" },
      { id: "ai_literacy", score: 8, rationale: "Good evidence of modern tool usage" },
      { id: "consistency_detail", score: 9, rationale: "Excellent consistency throughout" },
      { id: "brevity_impact", score: 8, rationale: "Concise with high impact content" },
    ],
    hiringDecision: "advance",
    rationale: "Strong candidate with proven track record of impact and technical depth",
    redFlags: [],
    strengths: [
      "Exceptional quantification of achievements",
      "Clear career progression",
      "Strong technical stack alignment",
      "Leadership experience demonstrated",
    ],
    atsScore: 92,
    raters: ["rater_1", "rater_2"],
    fleissKappa: 0.78,
    dateAdded: "2026-05-26",
  },
  {
    id: "gd-002",
    stratum: "standard_en",
    language: "en",
    targetRole: "Product Manager",
    seniority: "mid",
    resumeText: `SARAH CHEN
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
    overallScore: 72,
    criteria: [
      { id: "keyword_alignment", score: 7, rationale: "Good keywords but could be more specific" },
      { id: "skills_evidence", score: 7, rationale: "Skills demonstrated but lacking depth" },
      { id: "quantification_metrics", score: 6, rationale: "Some metrics but inconsistent" },
      { id: "ats_parsing", score: 8, rationale: "Clean format for ATS" },
      { id: "format_readability", score: 7, rationale: "Good structure, clear sections" },
      { id: "achievement_language", score: 6, rationale: "Some action verbs but duty-focused" },
      { id: "role_relevance", score: 8, rationale: "Relevant experience to role" },
      { id: "professional_brand", score: 6, rationale: "Generic branding" },
      { id: "education_credentials", score: 7, rationale: "Good education presented" },
      { id: "ai_literacy", score: 5, rationale: "Limited AI tool evidence" },
      { id: "consistency_detail", score: 7, rationale: "Generally consistent" },
      { id: "brevity_impact", score: 7, rationale: "Concise but could use more impact" },
    ],
    hiringDecision: "advance",
    rationale: "Solid candidate with good foundation, room for growth in quantification",
    redFlags: ["Limited technical depth", "Inconsistent achievement presentation"],
    strengths: ["Clear progression", "Relevant experience", "Good formatting"],
    atsScore: 75,
    raters: ["rater_1", "rater_2"],
    dateAdded: "2026-05-26",
  },
  {
    id: "gd-003",
    stratum: "non_english",
    language: "pt",
    targetRole: "Desenvolvedor Full Stack",
    seniority: "mid",
    resumeText: `CARLOS SILVA
Desenvolvedor Full Stack
carlos.silva@email.com | (11) 98765-4321

PERFIL PROFISSIONAL
Desenvolvedor Full Stack com 6 anos de experiência em desenvolvimento de aplicações web. Especialista em React, Node.js e arquitetura de microsserviços.

EXPERIÊNCIA PROFISSIONAL
TechBrasil | Desenvolvedor Full Stack | 2020 - Presente
• Desenvolveu plataforma SaaS atendendo 100K+ usuários ativos
• Implementou arquitetura de microsserviços reduzindo latency em 45%
• Liderou equipe de 4 desenvolvedores em projeto de migração de sistema legado
• Criou suite de testes automatizados aumentando cobertura para 85%

InovaTech | Desenvolvedor Frontend | 2018 - 2020
• Construiu dashboard interativo com visualização de dados em tempo real
• Otimizou performance de aplicação reduzindo tempo de carregamento em 60%
• Implementou design system componentizado

EDUCAÇÃO
Bacharelado em Ciência da Computação, USP | 2018

COMPETÊNCIAS TÉCNICAS
Frontend: React, TypeScript, Next.js, Tailwind CSS
Backend: Node.js, Python, PostgreSQL, MongoDB
DevOps: Docker, Kubernetes, AWS, CI/CD`,
    overallScore: 82,
    criteria: [
      { id: "keyword_alignment", score: 8, rationale: "Boa seleção de palavras-chave técnicas" },
      { id: "skills_evidence", score: 8, rationale: "Habilidades bem evidenciadas" },
      { id: "quantification_metrics", score: 9, rationale: "Excelente quantificação" },
      { id: "ats_parsing", score: 8, rationale: "Formato limpo para ATS" },
      { id: "format_readability", score: 8, rationale: "Boa estrutura e hierarquia" },
      { id: "achievement_language", score: 8, rationale: "Verbos de ação fortes" },
      { id: "role_relevance", score: 9, rationale: "Muito relevante para o cargo" },
      { id: "professional_brand", score: 7, rationale: "Marca profissional clara" },
      { id: "education_credentials", score: 7, rationale: "Formação adequada" },
      { id: "ai_literacy", score: 7, rationale: "Boa evidência de ferramentas modernas" },
      { id: "consistency_detail", score: 8, rationale: "Excelente consistência" },
      { id: "brevity_impact", score: 8, rationale: "Conciso e impactante" },
    ],
    hiringDecision: "advance",
    rationale: "Forte candidato com excelente evidência de impacto",
    redFlags: [],
    strengths: ["Excelente quantificação", "Stack moderno", "Liderança demonstrada"],
    atsScore: 85,
    raters: ["rater_1", "rater_3"],
    dateAdded: "2026-05-26",
  },
  {
    id: "gd-004",
    stratum: "edge_case",
    language: "en",
    targetRole: "Junior Developer",
    seniority: "junior",
    resumeText: `ALEX THOMPSON
Junior Developer
alex.t@email.com

EDUCATION
BS Computer Science, State University | 2024

PROJECTS
• Built personal website using React and GitHub Pages
• Contributed to 2 open source repositories on GitHub
• Completed online courses on JavaScript and Python

SKILLS
JavaScript, Python, HTML, CSS, Git
Learning: React, Node.js`,
    overallScore: 48,
    criteria: [
      { id: "keyword_alignment", score: 4, rationale: "Limited technical keywords" },
      { id: "skills_evidence", score: 4, rationale: "Skills listed but minimal evidence" },
      { id: "quantification_metrics", score: 2, rationale: "Virtually no quantification" },
      { id: "ats_parsing", score: 6, rationale: "Simple but parseable format" },
      { id: "format_readability", score: 5, rationale: "Basic structure" },
      { id: "achievement_language", score: 3, rationale: "Weak action verbs" },
      { id: "role_relevance", score: 5, rationale: "Appropriate for junior role" },
      { id: "professional_brand", score: 3, rationale: "No clear brand established" },
      { id: "education_credentials", score: 7, rationale: "Recent degree relevant" },
      { id: "ai_literacy", score: 5, rationale: "Some learning evidence" },
      { id: "consistency_detail", score: 6, rationale: "Consistent but sparse" },
      { id: "brevity_impact", score: 4, rationale: "Too brief, lacking substance" },
    ],
    hiringDecision: "review",
    rationale: "Entry-level candidate needs more experience and evidence",
    redFlags: ["No work experience", "Minimal project detail", "Weak achievement presentation"],
    strengths: ["Recent education", "Some open source contribution", "Learning mindset"],
    atsScore: 45,
    raters: ["rater_2", "rater_3"],
    dateAdded: "2026-05-26",
  },
  {
    id: "gd-005",
    stratum: "executive",
    language: "en",
    targetRole: "CTO",
    seniority: "lead",
    resumeText: `JAMES MITCHELL
Chief Technology Officer
james.mitchell@email.com | (555) 111-2222

EXECUTIVE SUMMARY
Visionary technology leader with 18+ years driving digital transformation at Fortune 500 companies. Led teams of 200+ engineers, managed $50M+ budgets, and delivered 3 IPOs. Expert in cloud architecture, AI/ML strategy, and scaling engineering organizations.

EXECUTIVE EXPERIENCE
GlobalTech Corp | Chief Technology Officer | 2019 - Present
• Led digital transformation across 12 business units, affecting 15M customers
• Managed technology budget of $75M, optimizing spend by 20% while increasing capabilities
• Built engineering organization from 80 to 250 engineers through strategic hiring
• Architected cloud migration saving $30M annually in infrastructure costs
• Served on executive committee reporting directly to CEO

DataDriven Inc. | VP of Engineering | 2014 - 2019
• Led 180-engineer organization across 5 global locations
• Delivered core platform processing $2B in transactions annually
• Reduced time-to-market for new features by 60% through DevOps transformation
• Mentored 5 directors who progressed to VP roles

Innovation Labs | Director of Engineering | 2009 - 2014
• Built machine learning platform serving 50M+ users
• Led engineering team through successful IPO (2012)
• Established engineering processes and culture scaled to 100+ engineers

EDUCATION
PhD Computer Science, MIT | 2009
MS Computer Science, Stanford | 2004
BS Computer Science, Carnegie Mellon | 2002

BOARD AFFILIATIONS
• Board Advisor, TechStartup Inc. (2021 - Present)
• Advisory Board, CS Department, Carnegie Mellon (2018 - Present)`,
    overallScore: 92,
    criteria: [
      { id: "keyword_alignment", score: 10, rationale: "Perfect executive-level keywords" },
      { id: "skills_evidence", score: 10, rationale: "Exceptional evidence at scale" },
      { id: "quantification_metrics", score: 10, rationale: "Outstanding quantification" },
      { id: "ats_parsing", score: 8, rationale: "Executive CV format, parseable" },
      { id: "format_readability", score: 9, rationale: "Executive-level presentation" },
      { id: "achievement_language", score: 10, rationale: "Powerful, results-driven" },
      { id: "role_relevance", score: 10, rationale: "Perfect CTO profile" },
      { id: "professional_brand", score: 10, rationale: "Exceptional executive brand" },
      { id: "education_credentials", score: 10, rationale: "Outstanding credentials" },
      { id: "ai_literacy", score: 9, rationale: "Strong strategic AI/ML evidence" },
      { id: "consistency_detail", score: 10, rationale: "Perfect consistency" },
      { id: "brevity_impact", score: 9, rationale: "Concise executive summary" },
    ],
    hiringDecision: "advance",
    rationale: "Exceptional executive candidate with proven track record at scale",
    redFlags: [],
    strengths: [
      "Proven executive experience",
      "Exceptional scale and scope",
      "Strong financial acumen",
      "IPO experience",
      "Board-level presence",
    ],
    atsScore: 95,
    raters: ["rater_1", "rater_2", "rater_3"],
    fleissKappa: 0.85,
    dateAdded: "2026-05-26",
  },
]

async function main() {
  console.log("🌱 Seeding Golden Dataset...")

  for (const entry of seedData) {
    goldenDataset.add(entry)
    console.log(`  ✓ Added ${entry.id}: ${entry.stratum} (${entry.language})`)
  }

  console.log(`\n📊 Dataset stats:`)
  console.log(`  Total: ${goldenDataset.size()}`)
  console.log(`  Target: ${Object.values(goldenDataset.getTargetCounts()).reduce((a, b) => a + b, 0)}`)
  console.log(`  Complete: ${goldenDataset.isComplete() ? "✅" : "⏳"}`)

  const byStratum = goldenDataset.getTargetCounts()
  for (const [stratum, target] of Object.entries(byStratum)) {
    const current = goldenDataset.getByStratum(stratum as any).length
    const status = current >= target ? "✅" : "⏳"
    console.log(`  ${status} ${stratum}: ${current}/${target}`)
  }
}

main().catch(console.error)
