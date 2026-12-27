# The whole app

`craft.md` is about one screen. This is what makes ten screens feel like one product made with care. Use it when the project has, or will have, more than one screen. The saved design wins over anything here.

## Pieces before pages
- Look for the piece before making it. If a button, field, row, dialog or message exists, use it; if it falls short, change it for everyone. Two that almost match look worse than one that is plain.
- A piece is finished with all its states: rest, hover, focus, pressed, selected, disabled, working and with an error, the ones that apply. Decide them when you create it, not on the screen where one is missed.
- Three levels of button and no more: main, quiet, and the one that destroys. One main per view.
- When a value repeats, it is a token. A loose color, size or corner in a component is a fault even if it looks right today.
- List each new piece under **Pieces** in `design.md`.

## Getting around
- From any screen the person knows where they are, how to go back and what else there is. The current section is marked by more than color.
- Two to five main sections, named with the words of the people who use it. On a phone they go at the bottom, within reach of the thumb; on a desktop at the side or the top. A menu hidden behind an icon is for what is rarely used.
- Each view has its address and its title. Going back returns to the same place: scroll, filters and what was typed.
- A dialog is for one short decision or a small form. It closes with Esc, returns focus to where it was and never opens another one. What takes longer is a page.
- The most frequent task takes the fewest steps. Count them from opening the app, and remove one.

## The same thing, the same way
- One word per action across the app, in the button, the message and the title: "Archive" never becomes "Hide" later.
- The main action is always in the same place, and so are search, filters and the way to close.
- One format for dates, money, names and quantities, written once in the code.
- Something that behaves the same looks the same, and something that looks like a link or a button is one.

## Numbers to meet
These have no taste in them. `mcp__eva__check_screen` measures the ones marked with *.
| What | Meet |
| --- | --- |
| Text against its background* | 4.5:1, or 3:1 from 24 px, or from 19 px in bold |
| Field borders, icons and focus against what is next to them | 3:1 |
| Tap target on a phone* | 44 px high |
| Text in a field on a phone* | 16 px or more: with less, an iPhone zooms the page |
| Smallest text* | 12 px, and only for a label in a dense tool |
| Different text sizes in the app | about 6 |
| Different corner radii | 3, plus the full circle |
| Answer to a touch | visible in 100 ms |
| Movement | 100 to 200 ms for small things, up to 300 for a panel; slows down as it arrives |
| Main content visible | 2.5 s on a mid-range phone |
| Things that jump while loading | none: images and late blocks have their space reserved |

The check also reports how many text sizes, typefaces and corners a page uses. A long list means that values were typed by hand: join the ones that nearly match.

## Between the two widths
Phone and desktop are the ends. Try 320, 768 and 1024 px too, and text at 200%. The layout changes where the content stops fitting, not at the size of a known device. On a tablet neither the phone's single column nor a squeezed desktop is right.

## What gets forgotten
An app looks unfinished by what nobody drew. When the main screens exist, go through these, and tell the user which ones are missing instead of adding them unasked:
- The first time someone enters, with nothing in it yet.
- Signing in, a wrong password, an expired session.
- A page that does not exist, one without permission, and no connection.
- The icon in the tab and on the phone's home screen, and the image shown when a link is shared.
- Emails, exported files and what comes out of the printer.

## Look at them together
After adding a screen, put it next to two that already existed. Same margins, same title position, same weight in the type, same way of showing a list? What differs without a reason is brought to the one in `design.md`. A new screen that is better than the old ones is still a fault until the others follow: say so and let the user decide.
