---
type: llm
focus: { source: file, path: socios.html }
---

This is the source of a list of club members in a project whose other screens link a shared `estilo.css`, use its `.orilla` header and one `.andarivel` row per item, with square corners, Georgia and the CSS variables for color.
The rules for those classes, and for any class the page adds, live in `estilo.css`, which you cannot see: do not fail the page for what only that file would show. Rows built by a script count the same as rows in the markup.
PASS if the page follows that look, button included. Small additions that use the same variables are fine.
FAIL if it defines its own palette or typeface, does not use `.orilla` and `.andarivel`, or adds cards, shadows, status pills or a rounded blue button.
