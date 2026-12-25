---
name: design
description: Use before building or changing any user interface, to fix the visual system first and cover every screen state.
---

# Design

Do this before writing interface code.

## First step: read the references
This page is the summary; the decisions are in three files in this skill's folder (its base directory is given when the skill loads). Before writing any interface code, Read the ones that apply, all in one go:
- `references/direction.md`: always when the project has no visual system yet, such as a first screen.
- `references/screens.md`: when you build or rework a screen. It is split by type: list, form, detail, dashboard, landing, settings.
- `references/states.md`: when the screen loads data or has actions.

Skip them only for a small change to a screen that already exists.

## Decide the look first
Start from a reference the user gave (a screenshot, a site, a brand) or from an explicit choice. Write it down in the spec or a short note before coding:
- **Type.** One or two families and a scale, for example 12 / 14 / 16 / 20 / 28. Name which size does which job.
- **Color.** A neutral ramp plus one accent. Every color has one role (text, surface, border, action, danger). No color is used "because it looks nice".
- **Spacing.** One base unit, such as 4 or 8 px, and only its multiples.

If the project has the `frontend-design` plugin installed, use it for the build.

For raster images, sprites or illustrations, use the `mcp__eva__generate_image` tool, which asks the user who makes it; review the result like your own work.

## Do not, unless the user asks
- Purple or blue-to-purple gradients.
- Small uppercase letter-spaced labels above headings, figures or columns.
- A row of summary figures nobody asked for.
- The same filled button in every row of a list.
- A grid of identical cards.
- Decorative icons that label nothing.
- Emojis as bullets or as icons.
- Shadow and large rounded corners on every element. Pick where depth matters.
- Lorem ipsum or placeholder copy. Use the product's real text, even rough.

## Every screen has four states
- **Ideal**: data present.
- **Empty**: says what goes here and offers the next action.
- **Loading**: shows the layout's shape, not only a spinner, when it takes more than a moment.
- **Error**: says what failed and what to do, and keeps what the person typed.

## Accessibility
- Text contrast meets WCAG AA: 4.5:1, or 3:1 for large text.
- Focus is visible on every interactive element, and the tab order follows the reading order.
- Touch targets are at least 44 px.
- Information never depends on color alone.

## Check before saying done
If the user wants the screen checked, use `mcp__eva__check_screen`: it opens the screen at phone and desktop width, simulates the states and walks the main action. Fix what it reports, then Read one screenshot per width and judge the design yourself. If they do not want it, do not open a browser: read the code for the four states and the end of each action, and do not claim you saw the screen.

Either way, look for the thing you can remove, and remove it. If a check could not run, say so.
