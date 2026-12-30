# Fisherman's cap

A knitting pattern, in Swedish and English, for a red ribbed fisherman's cap. Enter head size and
height, and the page works out the cast-on, the markers and every round of the crown.

Open it at https://mmichelli.github.io/fishermans-cap/. `?lang=sv` or `?lang=en` links straight to
one language; otherwise it follows what was chosen last, and then the browser.

GitHub Pages serves the files as they are, with no build. The page is `index.html`, and `pdf.js`
makes the PDF.

## The PDF

It is made in the browser, for the size, swatch and language chosen. `pdf.js` reads the words and
drawings off the page and lays them out on A4, so nothing is written twice. The class `screen` marks
what makes no sense on paper, and `paper` what is only for it. The libraries in `vendor/` (jsPDF and
svg2pdf.js, both MIT) and the typefaces in `fonts/pdf/` are fetched only when somebody asks for one.

## The design

The values are at the top of the style sheet, named by what they are for, and the rest of the page
uses them. The exceptions are the stitching and the shapes inside drawings.

- **Parts:** a choice, a number on a line, a figure, a tip, a round, a drawing.
- **Colour:** the page is a dive: `--surface`, `--shallow`, `--twilight`, `--midnight`, `--abyss`.
  From twilight down it is dark in both modes (`color-scheme: dark` on the band does it). Undyed
  cotton between, navy to read, pink for "look here". Red is yarn and nothing else. Brass is metal
  and thread. Each colour is one `light-dark(day, night)` pair.
- **Life:** the last script draws what lives in the water, on one canvas behind the text: beams of
  light, bubbles, a shoal, snow, jellyfish. The further down, the more. It stands still for anyone
  who has asked for less motion.
- **Workwear:** double topstitching where two bands meet, patches sewn on, numbers on tags.
- **Grid:** 12 columns, 4 on a phone (720 px and less). A thing takes 4, 6, 8 or all of them.
  Space comes in multiples of four.
- **Type:** Barlow Condensed for what is stamped on (title, headings, buttons, numbers) and
  Familjen Grotesk for what is read, in five sizes: 56 (44 on a phone), 32, 20, 17, 14. Words in
  drawings stay at 14 however wide the drawing is.

## What it remembers

Sizes, language and the rounds ticked off are kept in the reader's own browser and sent nowhere.
The ticks are kept for each size by itself, so a slip on the size does not lose them.

## Changing it

Every text is written twice, side by side: `lang="sv"` and `lang="en"` in the page, and `WORDS` in
the script. `plan()` is the calculation, and does not know about either.

Both typefaces are under the SIL Open Font License; the licences are in `fonts/`.
