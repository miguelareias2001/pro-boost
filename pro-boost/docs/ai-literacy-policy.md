# AI Literacy Policy (EU AI Act Art. 4)
**Organisation:** Pro Boost (Miguel Moreira Areias, sole operator)  
**Date:** 2026-06-22  
**Applicable to:** All personnel involved in operating, maintaining, or developing Pro Boost

---

## 1. Purpose

EU AI Act Article 4 requires providers and deployers of AI systems to take measures to ensure a sufficient level of AI literacy among their staff. This document records those measures for Pro Boost.

---

## 2. AI System in Use

| Property | Detail |
|---|---|
| Model | `qwen/qwen3-35b-a3b` (Qwen3 35B MoE) |
| Provider | LLMBase GmbH, Germany |
| Access | REST API (OpenAI-compatible SDK) |
| Purpose | Resume text evaluation (scoring) + resume HTML generation |
| Risk class | Non-high-risk (see `docs/ai-act-classification-assessment.md`) |

---

## 3. Literacy Measures

### 3.1 What the system does
The AI model receives structured prompts containing resume text, target role, and evaluation context. It returns either:
- A JSON object with 12 criterion scores and feedback (evaluation path)
- An HTML document representing an improved resume (generation path)

The model does not make autonomous decisions. It produces text output that is post-processed, sanitized, and presented to the user as advisory content.

### 3.2 Known limitations
- **Hallucination risk:** The model may invent qualifications, job titles, or metrics not present in the source resume. The system prompt explicitly forbids inventing metrics, but this must be monitored.
- **Language bias:** Evaluation quality may vary across languages. English and Portuguese are the primary supported languages.
- **No memory:** The model has no persistent memory across sessions. Each call is stateless.
- **JSON fragility:** The evaluation path requires structured JSON output. The system includes repair logic, but deeply malformed responses will fail evaluation and return an error to the user.

### 3.3 Escalation path
If the model produces output that appears harmful, factually incorrect, or discriminatory:
1. The operator (Miguel Moreira Areias) reviews the output
2. The affected user is notified and offered a credit refund
3. The incident is logged in `lib/breach.ts` if personal data may have been affected
4. LLMBase is contacted at `info@llmbase.ai` if a model-level issue is suspected

### 3.4 Monitoring
- Output quality is spot-checked via the admin endpoint `/api/admin/evaluation-quality`
- User complaints are tracked via `info@pro-boost.pt`

---

## 4. Training Record

As a sole-operator business, formal training courses are not practical. The operator has reviewed:
- EU AI Act full text (Regulation (EU) 2024/1689)
- LLMBase documentation and model cards
- Qwen3 technical report (model capabilities and limitations)
- CNPD guidance on AI and data protection

Review date: **2026-06-22**. Next review: **2027-06-22**.
