# A look that belongs to the subject

The layout is already calm: warm paper, one accent, one type size scale, cards with thin lines, a menu on the right, light and dark. Keep that. What makes a site memorable is **one** idea that could only belong to this course.

## Find the idea

Ask: what does this subject look like when it is happening? Then find the smallest way to show it.

| course | idea | where it appears |
| --- | --- | --- |
| project management | sand that settles into place, the course number formed from grains | first page only |
| data management | a book: cover, index, ribbon, coloured chapter tabs | first page, navigation, page turns |
| Python programming | code that lives in the background and runs when touched | behind the first page |
| networks | terms and packets drifting by; click one to learn it | behind the first page |
| accounting | a ledger with two columns that always balance | headings and rules |
| anatomy | a line drawing whose parts light up | chapter navigation |

Write down two or three ideas, reject the one any course could have (gradient blobs, floating icons, a robot, a graduation cap), and take the one a classmate would recognise without the title. Tell the student the idea in one sentence before you build it.

The idea lives on the first page and in small touches. On question pages everything is still: `body.calm` turns the background off there.

## Where to change things

- `app/theme.css`: fonts and colours. Loaded last, so it wins. Override the tokens from the top of `styles.css`, each with `light-dark(light, dark)`:
  `:root{--bg:light-dark(#f3f5f6,#14191c);--accent:light-dark(#0f5c6b,#7fcbd9)}`
- `app/icon.svg`: a simple mark from the same idea. It must read at 16px.
- `scene` in course.json: 15 to 40 real terms of the course, each with a short result.
- `app/js/scene.js`: replace it if the idea needs a different background. Keep `window.startScene = data => {}`, draw on `#scene`, stop when the page is hidden, and stay still for people who ask for reduced motion. Change its colours (`DAY`, `NIGHT`) with the theme.

## Rules that keep it professional

- One accent colour. Green and red only mean right and wrong.
- Text contrast at least 4.5:1, in both themes. Check muted text too.
- Sizes only from the scale `--fs-xs` to `--fs-xl`. Three radii. One easing. Do not add new values for one element.
- Touch targets at least 44px. Nothing may scroll sideways at 390px.
- Arabic runs right to left; code, formulas and English terms inside it stay left to right.
- Motion explains or confirms. It lasts under half a second, never loops beside text, and never moves something the student is about to press.
- Short labels: "Practice", not "Start your learning journey now". No emoji as icons, no invented numbers or testimonials.
- Space between things says what belongs together. Look for a button touching the card above it, or a last filter alone in its row.

## Fonts

The template ships Alexandria (Arabic and Latin) and JetBrains Mono (code). Both are under the SIL Open Font License, so they may be published with the site. For another font, read its licence first: many free Arabic fonts allow use but not uploading the files to a public repository. Load it in `theme.css` and set `--sans`.

## Look before you say it is done

Take screenshots of the first page, a lecture, an answered question, and the mock exam, on a phone and on a computer, in light and dark. Compare them with each other: same spacing, same sizes, same corners. Fix what you see. Then remove one decoration.

## If other skills are installed

None are required. When one of these is available, use it for its part and keep the rules above:

- `frontend-design`: when choosing the subject's idea.
- `impeccable` or `web-design-guidelines`: to review the finished pages. `jury` gives a score.
- `gsap-*` or `threejs-*`: only if the first page's idea needs more than CSS and canvas. Keep question pages free of them.
- `humanizer`: for long English text on the site. Never run it on past-paper questions or slide quotes, which must stay word for word.
