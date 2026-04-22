## Update: Iterative Resume Improvement Loop

- The generation endpoint now supports an iterative score-gated workflow.
- When evaluation context includes the original resume text, the server evaluates the resume, improves it, re-evaluates it, and repeats until a score of 95+ is reached or the max iteration limit is hit.
- The generate page now displays the loop attempts and the final winning evaluation without exposing raw model internals.
- Credit behavior remains unchanged: evaluation still consumes the credit, and generation remains a follow-up operation.
