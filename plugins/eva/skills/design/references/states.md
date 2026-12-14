# States

The words here are examples of what to say. Write yours in the user's language with the project's glossary.

## Empty
There are three different ones. Do not use the same text for all:
- **Nothing yet**: what will be here and the way to start. "No invoices yet. Create the first one and you will see here who still has to pay." plus the button.
- **All done**: say it as good news and do not push an action. "Nobody owes you money. Last payment: Ana, yesterday."
- **No results**: repeat what was searched and offer the way out. "Nothing for 'gomez' in March. Clear filters."

Align the message where the content would start. Leave out totals of zero, empty table headers and filters with nothing to filter.

## Loading
- Under about 300 ms, show nothing: a flash is worse than a wait.
- After that, placeholders with the real layout: same row height, same positions, so nothing jumps when data arrives. Three to five rows, varied widths.
- What is already known (title, navigation, filters) appears at once.
- When refreshing, keep the old data visible and mark it as updating.
- More than about 10 seconds needs progress or a sentence that says what is going on.
- Put `aria-busy="true"` on the region. Stop the shimmer under `prefers-reduced-motion`.

## Error
- Say what failed, whether anything was lost and what to do. "Your invoices did not load. Nothing was lost. Try again."
- Put it where the failure is: a field, a row, a block. The whole screen only when nothing can be shown.
- Keep what is still useful: old data with its date beats an empty screen.
- Retry is a button and shows that it is working. If it fails again, offer another way.

## After an action
The state most often forgotten. For each action, decide:
- **Working**: the button says so ("Sending...") and does not move anything.
- **Done**: the change shows where it happened ("Reminder sent today"), not only in a message that disappears.
- **Failed**: the row goes back to how it was, with the reason and a retry next to it.
- **Undo**: better than asking "are you sure?" when the action can be reversed. Confirm only what cannot, and name it: "Delete invoice A-0142?".
- Announce the result with `role="status"`, and keep focus in a sensible place.

## Extremes
Before saying done, try: one item, 200 items, the longest name, an amount with more digits than expected, no photo, no permission, offline, text at 200% zoom.
