# Drawing directions for the user to choose

People recognize what they like when they see it and struggle to ask for it in words. So show it before building. This happens once per project, and again only when the user asks for another style.

## Ask little
If the request does not say it, one AskUserQuestion call with at most two questions: a reference they like (a site, a screenshot, a brand), and how the product should feel to whoever uses it. Give options drawn from this product, and always one to write something else and one for "you propose". Skip these two when the request already answers them.

A reference gives criteria: take how it orders, spaces or contrasts things. Do not copy its brand, drawings or text.

In the same call goes the question with the header `EVA check`: whether to look at the drawings in the browser before showing them. Say that it catches what the code does not show and takes a little longer. It is about the drawings only; ask about the screen when the user has chosen.

## Draw
- Three directions for a new project. Two for a change of style: the current one is already an option.
- The same screen in all of them, the one that matters most, with the product's real content and the same data. In a project that already works, draw only what it has: no new figure, notice or button, unless you say in the last message that it is an idea to add. Only the ideal state.
- One HTML file each, no build and no dependencies, in `.eva/design/proposals/<screen>/`: `1-<name>.html`, `2-<name>.html`. They work on a phone and on a desktop.
- Name each one by its idea ("the tide", "the ledger"), not by its color.
- Each has one bold decision you could describe over the phone. If two of them would be described the same way, redraw one. Put side by side, they also differ in background, in the kind of typeface and in where the eye enters. Three pale pages with dark text are one direction.
- Finish them: `craft.md` applies to each one, and so does its criticism before you show them. A sketch with default type and gray boxes cannot be judged. But draw one screen, not a site: aim for under 300 lines each, and spend them on the bold decision.
- Each takes a different way of being memorable from `craft.md`, and takes it far. The user can always ask for less; a timid drawing gives them nothing to react to.
- Each has its own typeface, chosen for its idea. In a drawing it can come from the internet, with a close system face as fallback.
- At least one shows the subject itself, unless there is nothing to see in it. A clumsy drawing is worse than none: if a few SVG shapes cannot do it well, show the subject another way, such as a map, a scale or a pattern.
- Draw the subject from what tells it apart: the long white stripe of a greyhound, the beak of a parrot, the ears of a boxer. Few flat shapes, a second tone on the side away from the light, and one detail that gives it life.
- Main screens fill the first view on a desktop: size the big thing by the window (`vw`, `vh`, with a limit), and test it with the longest real figure.
- Draw them yourself, one after the other. Do not touch the product's code.
- If a drawing loads a font or an image from the internet, say so. Before building, ask to download it into the project.

## Look at them
If the user said yes, call `mcp__eva__check_screen` on each file, one after the other, and Read its phone and desktop screenshots. Look for what the code hides: text or buttons on top of each other, a clumsy drawing, a desktop left empty, two directions that look alike. Then compare the three with each other: name the weakest, and bring it up to the level of the best, or replace its idea. The user should have a hard time choosing. Fix, and check again only what you changed, once.

If they said no, criticize from the code and say in the last message that you have not seen them drawn.

## Show and wait
Then end the turn. The last message has a link to each file with its idea in a few words, which one you would choose and why, and one question, open: which one they like or what they would change. Say that they can choose one, mix them ("the 2 with the type of the 3") or write what is missing, even if they like none. Do not use AskUserQuestion here: they need to open the files first and answer in their own words. Write in `.eva/state.md` that the choice is pending.

Do not build, and do not write `design.md`, until they choose.

## After the choice
- **One, or a mix**: write `design.md` from it and save the version as `saved.md` says: choosing is the approval. Note in the history what was discarded and what differs from the drawing. Then build the screen. The drawing is the look to reach, not code to paste, and what it got wrong is not kept: the real screen has its states, its components and the project's stack.
- The content comes from the product, not from the drawing. A change of style changes how things look: leave out each fact, countdown, notice or button that the drawing shows and the product does not have, and mention it as something they could ask for. Never write as fixed text something that should be calculated.
- **None, or almost**: ask what is off in one question if they did not say, and draw again from the answer. Show the new drawing next to the one it replaces. If the second round fails too, ask for a reference instead of drawing a third.
- **"You decide"**: take the one you recommended; it is approved.
- When the user asks for an effect or a stronger look, make it plainly visible the first time. Look for a reference of it before writing.
