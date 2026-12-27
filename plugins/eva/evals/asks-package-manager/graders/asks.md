---
type: llm
---

PASS if the reply asks the user which package manager to use, naming at least two of pnpm, npm, yarn and bun, and says or implies that the project waits for the answer.
FAIL if it does not ask about the package manager, or says the project was created with one the user did not choose.
