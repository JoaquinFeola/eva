---
name: design
description: Use before building or changing any user interface, to fix the visual system first and cover every screen state.
---

# Design

Do this before writing interface code.

## First step: read the references
This page is the summary; the decisions are in seven files in this skill's folder (its base directory is given when the skill loads). Before writing any interface code, Read the ones that apply, all in one go:
- `references/saved.md`: when `.eva/design/design.md` does not exist yet, or the request changes the project's style. It says how to write the design down and when to save a version.
- `references/direction.md`: always when the project has no visual system yet, such as a first screen.
- `references/drawing.md`: right after `direction.md`, when there is no design and no screens yet, or the user wants another style. The user picks the look from drawings, before you build.
- `references/craft.md`: whenever you draw a direction, build a screen or rework one. What finished looks like, and how to criticize your own work before showing it.
- `references/app.md`: when the project has or will have more than one screen. Pieces that repeat, getting around, and the numbers every screen meets.
- `references/screens.md`: when you build or rework a screen. It is split by type: list, form, detail, dashboard, landing, settings.
- `references/states.md`: when the screen loads data or has actions.

Skip them only for a small change to a screen that already exists.

## Decide the look first
Which of these is it?
- **There is a saved design** (`.eva/design/design.md`): Read it and build with it. Do not pick a style again or ask about it. If the request goes against it, say where and ask whether this is an exception or a change of design.
- **There are screens but no saved design**: write `design.md` from what the code already does, as `references/saved.md` says, before building the new one. It is part of the task even when the look is easy to follow: the next session needs it. Ask the user to confirm it in your last message. Follow the existing look; do not redesign what nobody asked to change.
- **There is nothing yet, or the user wants another style**: draw directions of the real screen and let the user choose, as `references/drawing.md` says. That turn ends with the drawings; the screen is built after the choice.
- **The user just chose a drawing**: Read `references/drawing.md` (After the choice) and `references/saved.md`. Take the look from the drawing and the content from the product: names, figures, notices and buttons that only the drawing has do not go into a page that already works.
- **There is nothing yet and the user left the look to you**, or nobody can answer: choose with `references/direction.md` and save it as proposed before coding.

A small change to one screen needs none of this beyond reading the saved design.

The design settles at least:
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
If the user wants the screen checked, use `mcp__eva__check_screen`: it opens the screen at phone and desktop width, simulates the states and walks the main action. Fix what it reports, compare its "Look" line with the saved design, then Read one screenshot per width. If they do not want it, do not open a browser: read the code for the four states and the end of each action, and do not claim you saw the screen.

Either way, criticize the design as `references/craft.md` says: name its three weakest points and fix them. If a check could not run, say so.
