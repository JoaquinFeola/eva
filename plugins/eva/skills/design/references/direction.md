# Choosing a look

For when the project has no visual system yet. If it has one (`.eva/design/design.md`, tokens, a component library, existing screens), follow it and skip this file.

## Start from the subject
Answer these in one line each before picking any value:
1. **Where is it used?** A phone in the street, a desk all day, a wall screen. This sets density, text size and light or dark.
2. **What is the one thing to see first?** An amount, a name, a picture, a map. It gets the most size or the most contrast, and nothing else competes.
3. **What does this trade already look like?** Receipts, tickets, lab sheets, menus, timetables, ledgers. Borrow its structure (how it aligns, rules, numbers, groups), never its texture: no fake paper.
4. **Which two words would the owner use for it?** "Quick and serious" leads somewhere else than "warm and slow".

Then write one line for each direction, three for a new project and two for a change of style. They differ in structure, not only in color, and each one says which answer above it comes from. The first idea is usually the one every product gets, so keep it only if it clearly fits. If the user is choosing, `drawing.md` says how to draw them; if the look is up to you, pick one. Example for a ferry timetable: (a) the next departure fills the screen and the rest is a short list below; (b) the day as a vertical ruler, with now marked on it.

Make one bold decision in each direction and keep the rest quiet. A screen where every choice is the safe one looks like every other screen.

## The defaults to notice
These are what comes out when nobody decides. Any of them is fine as a choice with a reason you can name, not as a starting point:
- Cream or cool-gray page, white rounded cards, one green or blue button.
- Small uppercase letter-spaced labels over figures and table headers.
- Figures in a row of cards at the top, whatever the screen is for.
- The system font at 400 and 600, with every size between 13 and 16.
- A tinted pill for each status.
- Near-black background with one neon accent.
- A dark band across the top with a huge figure in a condensed face.

Test: swap the product name for another one. If the screen still fits, the direction is missing.

## Type
- One family is enough for most tools. Add a second only with a job for it, such as figures or headlines.
- Pick it for the content: many numbers need tabular figures (`font-variant-numeric: tabular-nums`), long names in tight columns need a narrower face, long reading needs a text face.
- If no font can be loaded, the system still offers serif, rounded, narrow, humanist and monospaced faces. Pick by what the subject needs, with a fallback for each platform.
- Make the jumps visible. 15 px next to 17 px reads as a mistake; 15 next to 24 reads as a decision. Four sizes cover most screens.
- Line height 1.4 to 1.6 for text, 1.0 to 1.2 for large figures and headlines. Lines of 45 to 75 characters.

## Color
- Build the neutrals with a slight tint of the main hue, so grays belong to the palette.
- The accent marks what can be done or what matters now. If it is on more than about a tenth of the screen, it stops marking anything, unless owning a large area is the bold decision.
- Danger, warning and success are separate from the accent. If the brand is red, errors need more than red: an icon, a word, a position.
- Check contrast on the real pair, including text over tinted backgrounds and placeholder text.
- Dark mode is its own set of values: lighter surfaces for what is closer, less saturated accents. Never an inversion.

## Space and shape
- Distance shows what belongs together: inside a group 4 to 8 px, between groups 24 or more. If all gaps are 16 px, there are no groups.
- Group with space first, then a line, then a background, and a box last. Never a box inside a box.
- One corner radius for controls and one for surfaces. Square corners are also a choice.

## Write it as tokens
Name by job, so a change happens in one place. The values live in the code; `design.md` says where they are and what each is for.

```css
:root {
  --text: ...; --text-quiet: ...; --surface: ...; --line: ...;
  --action: ...; --on-action: ...; --danger: ...;
  --size-small: ...; --size-body: ...; --size-title: ...; --size-figure: ...;
  --space-1: ...; --space-2: ...; --space-3: ...; --space-4: ...;
}
```
