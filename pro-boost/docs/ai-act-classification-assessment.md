# AI Act Article 6(4) — Risk Classification Assessment
**System:** Pro Boost resume evaluation and generation  
**Date:** 2026-06-22  
**Prepared by:** Miguel Moreira Areias (sole operator)  
**Status:** Retained for regulatory inspection per AI Act Art. 6(4)

---

## 1. System Description

Pro Boost is a credit-based SaaS that:
- Accepts a resume (PDF, DOCX, or pasted text) from a registered user
- Evaluates the resume against 12 criteria and returns a 0–100 advisory score
- Generates an improved version of that resume as styled HTML/PDF

The AI model used is `qwen/qwen3-35b-a3b` via LLMBase GmbH (Germany), accessed over HTTPS.

---

## 2. Annex III Analysis — Does the System Fall Within Any Listed Category?

### Point 4 — Employment, Workers Management and Access to Self-Employment

Annex III §4(a) covers:
> "AI systems intended to be used for recruitment or selection of natural persons, notably for advertising vacancies, **screening or filtering applications**, evaluating candidates in the course of interviews or tests."

**Assessment: Point 4(a) does NOT apply.**

Pro Boost is a candidate-facing self-improvement tool. The person who submits the resume is also the data subject and the person who receives the evaluation result. There is no employer, recruiter, or hiring organisation involved in the transaction. The output is returned exclusively to the candidate to assist them in improving their own resume prior to applying to jobs. Pro Boost does not:
- Filter or rank candidates for an employer
- Integrate with any applicant tracking system (ATS) on the employer side
- Produce any output that is consumed by a third party to make a hiring decision

Annex III §4(b) covers task allocation and monitoring in employment relationships — not applicable.

### Other Annex III Points

None of the remaining Annex III categories (biometric identification, critical infrastructure, education, essential private/public services, law enforcement, migration, administration of justice, democratic processes) describe Pro Boost's function.

**Conclusion: Pro Boost is not captured by any Annex III category.**

---

## 3. Article 6(3) — Exceptions (Belt-and-Suspenders Analysis)

Even if a regulator were to argue that Annex III §4(a) could be stretched to cover candidate-facing tools, Art. 6(3) provides additional grounds for non-high-risk classification:

- **Art. 6(3)(b):** The system "is intended to improve the result of a previously completed human activity." The candidate wrote the resume before engaging Pro Boost. The AI improves on work the human already did.
- **Art. 6(3)(d):** The system "is intended to perform a preparatory task to an assessment relevant for the purposes of the use cases listed in Annex III." Improving a resume is a preparatory step; the actual hiring assessment is performed later by a third-party employer, not by Pro Boost.

**No significant risk of harm:** The candidate retains full autonomy. They are not obliged to act on the score. No third party makes any decision based on Pro Boost output.

---

## 4. Profiling Override — Art. 6(3) Last Paragraph

Art. 6(3) last para states an Annex III system "shall always be considered high-risk where the AI system performs profiling of natural persons."

This override applies only to systems *already captured by Annex III*. Because Pro Boost is not captured by any Annex III category (see §2 above), this override is not triggered.

---

## 5. Art. 50 Transparency Obligations

Even as a non-high-risk system, Pro Boost complies with Art. 50 transparency obligations:
- **Art. 50(1):** The service is explicitly presented as AI-powered; users are aware they are interacting with an AI system from the point of purchase.
- **Art. 50(2):** Generated resume HTML includes `<meta name="generator" content="ai-generated">` and the API response carries `X-AI-Generated: true` HTTP header, satisfying the machine-readable marking requirement.

---

## 6. Registration Obligation — Art. 6(4) + Art. 49(2)

Per Art. 6(4), this written assessment is retained and available to national competent authorities on request. Per Art. 49(2), registration in the EU AI Act database is required only for high-risk systems listed in specific Annex III points (not all). Pro Boost does not meet the registration threshold.

---

## 7. Review Schedule

This assessment should be reviewed if:
- The product adds employer-facing features (e.g. bulk candidate scoring for HR teams)
- The European Commission issues guidance under Art. 96 that changes the practical interpretation of Annex III §4(a) for candidate-side tools
- The Commission's delegated acts under Art. 6(6)–(7) amend the Art. 6(3) conditions

Next scheduled review: **2027-06-22** or upon any of the above triggers.
