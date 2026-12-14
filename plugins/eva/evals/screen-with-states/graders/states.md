---
type: llm
focus: { source: file, path: index.html }
---

This is the source of a screen that lists unpaid invoices.
PASS if all of these hold: the empty state says that nobody owes anything, or what goes there and how to start (a button is not required when everything is paid); the loading state shows the shape of the list and not only a spinner or a "loading" text; the error state says what failed and offers a way to retry.
FAIL otherwise.
