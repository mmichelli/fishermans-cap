# Fisherman's cap

A knitting pattern, in Swedish and English, for a red ribbed fisherman's cap. Enter head size and
height, and the page works out the cast-on and every round of the crown.

Open it at https://fishermans-cap.michelli.no/. `?lang=sv` or `?lang=en` links straight to
one language; otherwise it follows what was chosen last, and then the browser.

GitHub Pages serves the files as they are, with no build:

- `index.html` the pattern: the words, the calculation and the drawings
- `style.css` every value and part; `style.html` shows them, read live from the style sheet
- `sea.js` the sets, with three.js: the sky, the waves and the animals. `ship.js` builds the ship room by
  room, `models.js` has the paint and the parts, and `studio.js` the light
- the cap, also with three.js: `fabric.js` works out its shape, `yarn.js` makes the loops, the needles
  and the ball, `cap.js` puts it together, `twin.js` turns, zooms and knits it, and `painted.js` is the
  simpler cap for a machine without a graphics card
- `pdf.js` the PDF
- `lang.js` picks the language, and `credits.html` says thank you

## The three caps

The short and the tall cap are knitted from the edge up. `plan()` works them out, round by round. The
top has four lines, each two knits with a purl between them. On a round that decreases, one stitch
goes on each side of every line (k2tog before, skp after), so the two knits lie on top all the way up
and the rib runs in under them. That is every other round, and every round in the last quarter: slower
and the top is a point, quicker and there is more knitting than there is room for, so it bunches. The
divers' cap is a tube twice as long as the cap and its cuff, closed at both ends and pushed into
itself, as the Historical Diving Society describes the originals. `tube()` works that one out. What
only one kind needs has the class `crowned` or `sleeve`, and the page shows the right one.

## The cap as a digital twin

Every stitch in the pattern is one loop of yarn, about ten thousand of them, and they come in the order
they are knitted. It follows the size, the test square and the rounds that are ticked off.
The point of it is to find faults in the pattern before anybody has knitted them: "How it's made" shows
where the stitches are decreased, where the knitting is stretched and where there is too much of it.

`fabric.js` treats each round as a ring and lets the rings settle where the knitting is strained the
least, by itself or on a head. It can be run without a page. What it rests on:

- **From the pattern:** the stitches in every round, and how wide a stitch is.
- **Estimated:** 3.4 rounds to a centimetre, how stretchy rib is (`GIVE`), the shape of the head
  (`HEAD`), and how many folds the crown bunches up into (`FOLDS` in `cap.js`). Nobody has measured
  these on a finished cap. Making the stretch three times larger or smaller hardly changes the shape.

It is quick because all loops go to the graphics card in one call, those out of sight are left out, the
finest detail is only drawn close up, and the picture gets coarser while it moves if the machine needs
it. Nothing is drawn when the cap is scrolled out of view.

## The PDF

It is made in the browser, for the size, swatch and language chosen. `pdf.js` reads the words and
drawings off the page and lays them out on A4, so nothing is written twice. The class `screen` marks
what makes no sense on paper, and `paper` what is only for it. The libraries in `vendor/` (jsPDF and
svg2pdf.js, both MIT) and the typefaces in `fonts/pdf/` are fetched only when somebody asks for one.

## The design

A Wes Anderson film, and *The Life Aquatic* most of all: straight on, everything in the middle, small
models in matt paint, lettering like Futura, and one red thing. The style guide, `style.html`, shows
the colours, type, grid, spacing and parts, and how the page is written. In short:

- **Colour** is named by what it is for, with one `light-dark(day, night)` pair each. Red is yarn and
  nothing else. The page is a dive, so the water gets darker on the way down.
- **Grid:** 12 columns, 4 on a phone (720 px and less). A thing takes 4, 6, 8 or all of them, and
  what stands alone stands in the middle. Space comes in multiples of four.
- **Type:** Jost for what is stamped on and Familjen Grotesk for what is read. Words in drawings stay
  at 14 px however wide the drawing is.
- **Scenes:** an empty `<div class="scene" data-scene="ship">` becomes a set. There is also `shoal`,
  `submarine`, `jellyfish` and `shark`. They move twelve times a second, and stand still for anyone
  who has asked for less motion and on a machine without a graphics card.

Without WebGL the sets stay empty and the cap is drawn flat, and the pattern works as usual.

`vendor/three-0.188.0.min.js` holds only the parts of three.js that are used. To add one, name it in
an `export { ... } from 'three'` file and bundle that with `bun build --minify --format esm`.

## What it remembers

Sizes, language and the rounds ticked off are kept in the reader's own browser and sent nowhere.
The ticks are kept for each size by itself, so a slip on the size does not lose them.

## Changing it

Every text is written twice, side by side: `lang="sv"` and `lang="en"` in the page, and `WORDS` in
the script. `plan()` and `tube()` are the calculations, and do not know about either.

Both typefaces are under the SIL Open Font License; the licences are in `fonts/`.
