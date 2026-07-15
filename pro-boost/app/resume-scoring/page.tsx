import { NextPage } from "next";
import { LegalPageLayout } from "@/components/legal/LegalPageLayout";
import { LegalSection } from "@/components/legal/LegalSection";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";

const ResumeScoringPage: NextPage = () => {
	const criteria = [
		{ name: "Keyword Alignment & Relevance", weight: 18, description: "Extract exact terminology from job description; keywords used in achievement context (not stuffed); hard skills, soft skills, and industry terminology all present; certifications named fully." },
		{ name: "Skills-Based Evidence", weight: 15, description: "Every skill proven with quantifiable achievement; 60/40 hard/soft skills balance; proficiency level shown; AI literacy demonstrated; emotional intelligence evident; continuous learning visible." },
		{ name: "Quantifiable Achievements", weight: 14, description: "Every achievement has a number; $ for revenue/budget/savings; % for growth/efficiency; time for speed/deadlines; volume for scale; includes context/baseline comparisons." },
		{ name: "ATS Parsing Compatibility", weight: 12, description: "Single-column layout; standard section headings (Experience, Education, Skills); web-safe fonts (Arial, Calibri, Georgia); .docx or text PDF; no tables/graphics; contact info in body not headers/footers." },
		{ name: "Format & Structure Scannability", weight: 10, description: "1 page (0-7 years) or 2 pages (8+ years); clear hierarchy; consistent spacing; logical flow; most important info at top; adequate white space; left-aligned content." },
		{ name: "Achievement-Oriented Language", weight: 9, description: "Strong action verbs (Spearheaded, Orchestrated, Built); result-focused not duty-focused; past tense for previous roles; no 'responsible for' or passive voice; demonstrates initiative." },
		{ name: "Relevance to Target Role", weight: 8, description: "Summary tailored to target role; relevant experience prioritized; job requirements addressed explicitly; minimally relevant content removed; industry terminology used." },
		{ name: "Professional Brand & Value Proposition", weight: 6, description: "Specific professional title/identity; clear value proposition; unique differentiation; consistent narrative; authentic voice (not AI-generic); industry perspective." },
		{ name: "Education & Credentials Visibility", weight: 4, description: "Degree, major, school, graduation year displayed; certifications with dates; GPA if 3.5+ and early career; relevant honors; professional development visible." },
		{ name: "Modern Skills & AI Literacy", weight: 2, description: "AI tools used for productivity (ChatGPT, Copilot, etc.); automation/scripting experience; modern development stack; cloud platforms; data-driven tools; tech adaptability evidence." },
		{ name: "Consistency & Attention to Detail", weight: 1, description: "Zero spelling/grammar errors; consistent date formats; consistent punctuation and capitalization; proper verb tense; proper contact info." },
		{ name: "Brevity & Impact", weight: 1, description: "Every word earns its place; no fluff; low-impact content removed; repetitive content eliminated; references available upon request; no 'available upon request' line." },
	];

	const readinessLevels = [
		{ label: "Excellent", range: "85-100", color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300", description: "Resume meets industry best practices and is ready for applications." },
		{ label: "Good", range: "70-84", color: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300", description: "Resume is strong with minor improvements possible." },
		{ label: "Needs Work", range: "50-69", color: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300", description: "Resume has significant areas for improvement." },
		{ label: "Not Ready", range: "0-49", color: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300", description: "Resume requires substantial revision before use." },
	];

	return (
		<LegalPageLayout
			title="Resume Scoring Guide"
			description="How our AI-powered resume evaluation system works"
			lastUpdated="May 20, 2026"
		>
			{/* Introduction */}
			<LegalSection title="How Resume Scoring Works">
				<p className="mb-4">
					Our AI-powered resume evaluation system analyzes your resume against 12 criteria
					that reflect modern hiring practices and ATS (Applicant Tracking System) requirements.
					Each criterion is scored from 0-10, and an overall score (0-100) is calculated using
					weighted averaging.
				</p>
				<p>
					This scoring system is based on 2026 research into AI-era resume evaluation best practices
					and is designed to help you understand the strengths and weaknesses of your resume.
				</p>
			</LegalSection>

			{/* The 12 Criteria */}
			<LegalSection title="Evaluation Criteria">
				<p className="mb-4">
					Your resume is evaluated against the following 12 criteria. Each criterion receives
					a score from 0-10, and the overall score is a weighted average.
				</p>
				<div className="space-y-4">
					{criteria.map((criterion, index) => (
						<div key={index} className="border rounded-lg p-4">
							<div className="flex items-start justify-between mb-2">
								<h3 className="font-semibold">{criterion.name}</h3>
								<Badge variant="outline">{criterion.weight}%</Badge>
							</div>
							<p className="text-sm text-muted-foreground">{criterion.description}</p>
						</div>
					))}
				</div>
			</LegalSection>

			{/* Scoring Calculation */}
			<LegalSection title="How Scores Are Calculated">
				<p className="mb-4">
					Each criterion is scored independently from 0-10 based on how well your resume
					demonstrates the qualities described. The final overall score is calculated using
					a weighted average:
				</p>
				<div className="bg-muted p-4 rounded-lg mb-4">
					<p className="font-mono text-sm">
						Overall Score = Σ(Criterion Score × Weight) ÷ 100
					</p>
				</div>
				<p>
					For example, if you score 8/10 on Keyword Alignment (18% weight) and 7/10 on
					Skills-Based Evidence (15% weight), those criteria contribute (8×0.18) + (7×0.15) = 2.49
					points to your overall score.
				</p>
			</LegalSection>

			{/* Readiness Levels */}
			<LegalSection title="Readiness Levels">
				<p className="mb-4">
					Based on your overall score, your resume is classified into one of four readiness levels:
				</p>
				<div className="grid md:grid-cols-2 gap-4">
					{readinessLevels.map((level, index) => (
						<div key={index} className={`border rounded-lg p-4 ${level.color}`}>
							<div className="flex items-center justify-between mb-2">
								<h3 className="font-semibold">{level.label}</h3>
								<span className="text-sm font-mono">{level.range}</span>
							</div>
							<p className="text-sm">{level.description}</p>
						</div>
					))}
				</div>
			</LegalSection>

			{/* Limitations */}
			<LegalSection title="Limitations & Disclaimers">
				<p className="mb-4">
					Please understand the limitations of this scoring system:
				</p>
				<ul className="list-disc pl-5 space-y-2">
					<li><strong>AI Assessment:</strong> Scores are generated by AI and may not reflect human judgment or industry-specific expectations.</li>
					<li><strong>Guidance Only:</strong> Scores are intended as guidance for improvement, not as definitive measures of employability.</li>
					<li><strong>Context Matters:</strong> The ideal resume varies by industry, role, experience level, and geographic location.</li>
					<li><strong>No Guarantee:</strong> A high score does not guarantee job interviews or offers. A low score does not mean you are unqualified.</li>
					<li><strong>Human Review:</strong> We recommend having your resume reviewed by professionals in your target industry.</li>
				</ul>
			</LegalSection>

			{/* Human Review */}
			<LegalSection title="Right to Human Review">
				<p className="mb-4">
					Under GDPR Article 22, you have the right to request human review of automated
					decisions made about your resume. To request human review:
				</p>
				<ol className="list-decimal pl-5 space-y-2">
					<li>Contact us at <Link href="mailto:info@pro-boost.pt">info@pro-boost.pt</Link></li>
					<li>Use the subject line "Human Review Request"</li>
					<li>Include your evaluation results (scores and feedback)</li>
					<li>We will provide a human review within 14 days</li>
				</ol>
			</LegalSection>

			{/* Data Processing */}
			<LegalSection title="Data Processing">
				<p>
					Your resume content is processed by our EU-hosted AI provider (LLMBase, Germany) to generate scores and feedback.
					For information about how your data is handled, please see our{" "}
					<a href="/privacy-policy" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
						Privacy Policy
					</a>.
				</p>
			</LegalSection>
		</LegalPageLayout>
	);
};

export default ResumeScoringPage;
