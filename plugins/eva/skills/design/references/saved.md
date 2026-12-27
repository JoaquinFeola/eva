# Saving the design

The design of a project lives in `.eva/design/` and goes in git. Write it in the language of the other `.eva/` files.

```
.eva/design/
  design.md     the design in force
  history.md    one entry per version, newest first
  v1/  v2/      each approved version: its design.md and up to 4 screenshots
  proposals/    the directions that were drawn, chosen or not
```

## design.md
One page. Someone who has never seen the product should be able to build a new screen with it:
- **Covers**: every surface it applies to (site, app, emails, store page) and where each one's code is.
- **Idea**: what the product should feel like and the one bold decision, in two or three sentences.
- **Values**: type, color, spacing and shape. Say what each is for and the file that holds it. Do not copy the numbers here: two lists drift apart.
- **Pieces**: the components and layouts that repeat, and where they are.
- **Movement**: what moves, when, and what stays still.
- **What does not go**: what was ruled out and why. This is what the code cannot tell the next session.

Describe what is there. Writing it from existing screens is not a chance to improve them: a new piece takes the corners, lines and sizes the others already have. If something had to be added or changed, such as a darker tone for contrast, list it apart as yours. If the screens contradict each other, say which one wins and ask; do not write the average.

## Who approves
The design belongs to the user. A design you wrote from existing screens, or chose yourself, is a proposal: put `Status: proposed` on its first line, build with it, and ask for the yes in your last message. When they approve, remove that line and save the version. Silence, or moving on to another request, is not a yes.

## Saving a version
Only when the user approves the first design or a change of style. Fixing a margin, adding a screen or adding a piece updates `design.md` and is not a version.
1. Copy the approved `design.md` to `vN/design.md`, N being the next free number. Never edit or delete an earlier version's folder.
2. Copy up to 4 screenshots there, phone and desktop, if `mcp__eva__check_screen` already took them. Do not open a browser just for this: without screenshots, say so in the history.
3. Add the entry to `history.md`: version, date and name; who chose it; what it replaces and why; what was discarded; what the screenshots show.

## Changing the style
- Only the look changes. Compare each page with how it was: the same data, notices and actions, none added from the drawing and none lost. Mention what the drawing had and the product does not, as something they could ask for.
- If the design in force has no version folder yet, save it as one first, so there is something to go back to.
- Go through every surface under **Covers**. A site in the new style next to an app in the old one is an unfinished change: do them all, or say which are left.
- To go back to an earlier version, use its `design.md` as the target and save the result as a new version. The code comes from git, not from that folder.
- When you show the user a changed look, show before and after together: one page or image with both, labeled, at the same width. The same goes for comparing two versions.
