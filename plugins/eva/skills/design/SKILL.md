---
name: design
description: Use before building or changing any user interface, to fix the visual system first and cover every screen state.
---

# Design

Do this before writing interface code.

## Decide the look first
Start from a reference the user gave (a screenshot, a site, a brand) or from an explicit choice. Write it down in the spec or a short note before coding:
- **Type.** One or two families and a scale, for example 12 / 14 / 16 / 20 / 28. Name which size does which job.
- **Color.** A neutral ramp plus one accent. Every color has one role (text, surface, border, action, danger). No color is used "because it looks nice".
- **Spacing.** One base unit, such as 4 or 8 px, and only its multiples.

If the project has the `frontend-design` plugin installed, use it for the build.

For raster images, sprites or illustrations, use the `mcp__eva__generate_image` tool, which asks the user who makes it; review the result like your own work.

## Do not, unless the user asks
- Purple or blue-to-purple gradients.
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
Open the screen. Look at it at phone width and desktop width. Walk the four states.
