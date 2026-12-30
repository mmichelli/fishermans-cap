# Fisherman's cap

A knitting pattern, in Swedish and English, for a red ribbed fisherman's cap. Enter head size and
height, and the page works out the cast-on, the markers and every round of the crown.

Open it at https://mmichelli.github.io/fishermans-cap/. `?lang=sv` or `?lang=en` links straight to
one language; otherwise it follows what was chosen last, and then the browser.

Everything is in `index.html`; GitHub Pages serves it as it is, with no build.

## The design

The values are at the top of the style sheet, named by what they are for, and the rest of the page
uses them. The exceptions are the stitching, the shapes inside drawings, and `.deep`, which is dark
in both modes and so sets its own ink and yarn.

- **Parts:** a choice, a number on a line, a figure, a tip, a round, a drawing.
- **Colour:** the page is a dive: `--sea-0` to `--sea-4` get deeper from top to bottom, and the
  diver stands in `--deep`. Undyed cotton between, navy to read, pink for "look here". Red is yarn
  and nothing else. Brass is metal and thread. Dark mode has its own set.
- **Workwear:** double topstitching where two bands meet, patches sewn on, numbers on tags.
- **Grid:** 12 columns, 4 on a phone (720 px and less). A thing takes 4, 6, 8 or all of them.
  Space comes in multiples of four.
- **Type:** Familjen Grotesk in five sizes: 48 (36 on a phone), 28, 20, 17, 14. Words in drawings
  stay at 14 however wide the drawing is.

## Changing it

Every text is written twice, side by side: `lang="sv"` and `lang="en"` in the page, and `WORDS` in
the script. `plan()` is the calculation, and does not know about either.

The typeface is under the SIL Open Font License, in `fonts/OFL.txt`.
