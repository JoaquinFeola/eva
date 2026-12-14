# Screens by type

Read the section for the screen you are building.

## Lists and tables
- Order by what the person came to solve and say the order if it is not obvious.
- One row, one line of thought: what it is, the figure that matters, its situation. Everything else goes in the detail.
- **The repeated action.** A filled button in every row makes a wall of buttons and hides the data. Choose one: the whole row opens the detail and the action lives there; a quiet text button in the row; or one main button for the first or selected row, quiet ones for the rest. Keep the 44 px touch area even when the button looks small.
- On a phone, at least 5 rows fit on the first screen. Work it out before writing the CSS: the top block takes at most 220 px and each row at most 100 px with its padding. That is two lines of text: name and figure on the first, situation and action on the second. The action never gets a line of its own; its 44 px touch area can overlap the row's padding. If something does not fit, it goes to the detail.
- Right-align figures with tabular digits, and align headers with their column. Leave out the header row when the content explains itself.
- A table becomes a list on a phone. Do not scroll it sideways unless comparing columns is the point.
- Status as words ("22 days late"), with color as a second signal. Color only what needs attention: if every row has a pill, none stands out.
- Keep one status on one line. Try the longest real name, the largest amount and a missing value.

## Forms
- One column. Labels above the fields and always visible: a placeholder is not a label.
- Ask only what is needed now. Mark the optional ones, not the required ones.
- Field width suggests the answer: a postcode is short.
- Use the right input: `type`, `inputmode`, `autocomplete`, and a native control before a custom one.
- Validate when leaving the field, not at each key. The message goes next to the field and says how to fix it.
- On a failed submit, keep everything typed and move focus to the first problem.
- The button says what happens: "Create invoice". While sending it keeps its width and cannot be pressed twice.

## Detail of one thing
- The name and the situation first, then the main action, then the rest in groups by question ("what they owe", "what we sent"), not by database table.
- At most one main action. The destructive one is apart, quiet, and says what gets lost.

## Dashboards
- Write the question each block answers. A block with no question goes out.
- A figure needs something to compare with: last month, a target, a limit. Without it, it is decoration.
- The most important block is larger. A grid of equal cards says nothing matters more.
- A line for change over time, bars to compare, a plain number for one value. Label directly instead of a separate legend when there is room.

## Landing pages
- The first screen says what it is, for whom and what to do, in the product's own words. Show the real product, not an abstract illustration.
- Each section answers the next doubt: how it works, what it costs, who uses it, what happens if it goes wrong. Leave out sections that exist only because landing pages have them.
- Change the layout when the content changes, not to create variety. Avoid three columns of icon, title and sentence.
- One main action, the same words every time it appears.
- Never invent testimonials, customer logos or figures. Leave a marked gap and tell the user.

## Settings
- Group by what the person wants to change. Show the current value without opening anything.
- Say whether a change applies at once or needs saving, and do the same across the whole screen.
