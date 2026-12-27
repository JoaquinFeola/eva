# Finish

What separates a correct screen from one people like to look at. Use it twice: while making the screen, and to criticize it before showing it. The saved design wins over anything here.

## Standards
Each one can be checked by looking.

- **Hierarchy.** With eyes half closed, one thing stands out, and it is what the person came for. The largest text is at least twice the body size, unless the screen is a dense tool.
- **Composition.** Few vertical edges, and everything sits on one of them. Space is uneven on purpose: tight inside a group, wide between groups, widest around the main thing. On a desktop the width is used for something: a second column, a wider drawing, details next to the list. A phone column centered on a wide page is an unfinished desktop, and so is one at phone size: on a wide screen the main thing and its text grow, and the first view is composed down to the bottom, not left empty below a block at the top. No panel exists only to fill a gap.
- **Type.** The face was chosen for this product and someone could say why. The platform's default sans is a decision only in a tool that should feel like part of the system. At the largest size, check letter spacing, line breaks and that no single word is left alone on the last line. Real punctuation, and figures that align. Text to read is 16 px or more, on a desktop 17 or 18, and nothing goes under 14: small gray captions everywhere look like a wireframe.
- **Color.** There is a color you would remember the product by, and it holds an area or a role big enough to notice. Backgrounds, lines and quiet text belong to the same family. Gray with one accent button is what appears when nobody chose, and so is a page in a very pale tint of its own accent. Two or three real colors that belong together, at different strengths, go further than one color and its tints. Hover, pressed, selected and disabled come from the palette too.
- **Image.** If the subject is something people see (a place, food, a plant, an object), the screen shows it: a photo, a drawing, a map, a diagram, a pattern taken from it. Draw it in SVG when a few shapes are enough and it looks intended; for a plant, a face, an animal or a place, `mcp__eva__generate_image` asks the user who makes it. A drawing carries information or sets the place. If neither, take it out. When the same kind of thing repeats, its drawings differ as the things do: one icon copied for every item says nothing about any of them.
- **Depth.** There is a front and a back: something overlaps, something is cut by the edge, light comes from one side, tones get deeper toward what matters. It is built with color and position, not with a shadow under every box. Completely flat is fine when the idea is a printed sheet or a sign.
- **Drawing.** A drawing is as finished as the type next to it: two or three tones per shape, one direction of light, lines of one weight, proportions that could be real, the features that tell this thing from a similar one, and large enough to enjoy. Outlined boxes with a label inside are a wireframe, also when they are called a map.
- **Movement.** Every action gets an answer the eye can follow in 100 to 300 ms: the row that was done leaves, the total changes where it is. One moment may take longer if it tells something. All of it stops with `prefers-reduced-motion`, and nothing needs it to be understood.
- **Details.** Icons from one family, with one stroke width. Corners, borders and shadows repeat the same few values. Focus is designed, not the browser's blue. The empty state is as cared for as the full one. The longest name does not break anything. A drawing may pass behind a large title, never behind small text, at any width. A bar fixed over the content has a solid background, and the page leaves room for it at the end.
- **Identity.** Hide the name and the logo. Would someone who uses the product recognize it? Would the screen fit a different product as it is? If it would, the bold decision is missing or too timid. Then imagine it at the size of a stamp among ten others: it should still be the one you can point at.

## What makes one memorable
The standards avoid faults. This is where the look comes from. Choose one or two that fit the idea and take them far; all of them at once is noise.
- **Scale.** The main thing is far larger than feels safe: a name across the whole width, a figure as tall as a third of the screen.
- **A field of color.** A color fills a whole side or half of the screen and holds the content, instead of tinting buttons.
- **Crop.** A drawing or a photo is larger than its space and leaves through an edge.
- **The data is the picture.** Quantity, time or progress is drawn as the thing itself: a level that rises, a path that advances, a day that gets dark.
- **An odd layout with a reason.** Uneven columns, a list that follows a real route, a margin that holds the numbers.
- **Material from the subject.** The lines, marks, signs and colors its people already use, redrawn and flat.
- **One moment.** Something happens when the main action is done that this product would do and another would not.

In a tool used all day this lives in one place and the rest stays quiet. In a page seen once it can lead.

Finish does not mean more things. A quiet screen meets all of this with one good face, one color with a reason and exact spacing.

## Criticize before showing
Do it once for each drawing and once for each screen, before the user sees it.
1. Look at it. With a screenshot from `mcp__eva__check_screen`, Read it, phone and desktop. Without one, read the code and work out what it draws; do not open a browser the user did not agree to, and do not say you saw it.
   What twelve drawings got wrong the first time, so look for it: a big figure wider than its box; a label crossed by a line, a bar or the drawing behind it; a mark hidden behind a taller one; a row that wraps under the wrong column on a phone; the main drawing cut out of the phone's first view; a screen that is right in one state and unreadable in another, such as pale text over a pale moon.
2. Name the three weakest points, each with the standard it fails and where: "Composition: on a desktop the list is 560 px in the middle of an empty page". "It looks good" is not an answer; there are always three.
3. Say in one sentence what someone would remember of it an hour later. If the answer is a color or "it is clean", that is the first of the three.
4. Fix them, the largest first. A change nobody would notice does not count as a fix.
5. Check that the fixes did not add noise: take out one thing that is not missed.

One round is enough, two when the first changed the composition. Do not tell the user the whole list: mention only what you could not solve.
