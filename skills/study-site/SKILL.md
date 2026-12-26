---
name: study-site
description: Builds a complete, polished exam-prep website for a university or school course from the student's own slides and past papers - lecture summaries, explained questions with the source slide highlighted, step-by-step visual explanations, Python code tracing, flashcards, timed mock exams, past finals, an admin panel and publishing. Use it whenever someone wants a study site, exam app, quiz app, question bank or revision tool for a course, even if they only say "turn my slides into something I can study from", "make me an app for my networks course", "سو لي موقع مذاكرة", "ابي تطبيق لمادتي", "سو لي أسئلة من السلايدات" or "أضف اختبار للموقع". Also use it to add lectures, questions, exams or pictures to a site made with it, to check its questions, or to restyle or publish it.
---

# Study site

You turn a course's slides and past papers into a study website that students trust and enjoy. The template in `assets/template` already has the pages, the player, the admin panel and the design. Your work is the part that decides the quality: the right scope, correct questions, explanations that show *how*, and one visual idea that belongs to this subject.

Talk to the student in their language. For Arabic speakers that means simple Arabic, technical terms in English as they appear in the slides.

## What makes these sites good

Keep these in mind at every step. They come from building real course sites and being corrected by the students who used them.

1. **The slides are the limit.** A correct fact that is not in the slides is still wrong here, because the exam will not ask it and it costs the student time. If something is outside, leave it out or ask.
2. **Never guess an answer.** Every question points to a slide and an exact quote. Code answers come from running the code. When a past paper's own key looks wrong, say so to the student instead of copying it or silently changing it.
3. **Show the working, not only the answer.** After an answer the student sees why it is right, why *their* choice is wrong, the sentence on the slide, and a picture or run that builds up one step at a time.
4. **Pick the picture for the question.** A subnet question needs a table of the calculation, a protocol needs a timeline, a loop needs its run. The same diagram under every question teaches nothing.
5. **One idea from the subject carries the look.** Everything else stays calm, so the student reads and does not fight the page.
6. **Progress is sacred.** Never change or reuse a question id once the site is shared. Saved answers hang on it.

## The work

Do these in order. Read the reference when you reach its step, not before.

### 1. Agree on the scope — read `references/scope.md`
Collect the slides and papers, list what is in each, and settle what the exam covers. Ask only what the files cannot tell you: which lectures count, and which kinds of question will *not* come. Write the answers in `SCOPE.md` in the site folder, and follow it for the rest of the work.

### 2. Start the site
```
python <skill>/scripts/new_site.py <folder> --id net101 --code NET101 --title "Computer Networks" --lang en
```
`--lang` is the language of the questions, normally the language of the exam. The menu is Arabic either way. Add `--example` to get a small working course and see how everything fits together.
Put the slides in `sources/slides` as `L01.pdf`, `L02.pdf`…; papers go in `sources/papers`. Export PowerPoint files to PDF first.

### 3. Write the content — read `references/content.md`, then `references/questions.md`
Fill `app/data/course.json` and `app/data/content.json`. Work one lecture at a time: read all its slides, write its summary, its questions and its cards, then build. Finishing one lecture fully before the next catches mistakes while the slides are fresh, and gives the student something to look at early.

### 4. Add the explanations that move — read `references/visuals.md`
Give each question whose answer has a *how* its own picture. In a programming course, runs are recorded from real Python and the picture is linked to the run.

### 5. Build and check, after every lecture
```
python <skill>/scripts/build.py <folder>
```
It draws the slide pages, runs all code, finds each quote on its slide and marks it, and checks the questions. Fix everything it calls WRONG. Look at each "look at" line and decide. Needs `pip install pymupdf pillow`.

The script proves that a quote exists and that code prints what you said. It cannot tell whether a question is clear or its answer follows from the quote, so also do the second review in `references/questions.md`.

### 6. Give it its own look — read `references/design.md`
Choose the subject's idea and apply it in `app/theme.css`, `app/icon.svg`, the `scene` list and, if it earns it, a small script. Show the student the first version before you decorate more.

### 7. Try it like a student
```
npm install
npm run dev
```
Open http://localhost:4325. Answer right and wrong, open the slide, play a picture, finish a short mock exam, reload in the middle. Check a phone width (390px), light and dark, and that nothing scrolls sideways. If you have a browser tool, do this yourself and look at screenshots.

### 8. Publish and look after it — read `references/publish.md`
Publishing makes the site public, so do it when the student asks. Then help with the admin panel: visits, the questions people miss, reports, a notice, pausing the site, hidden sections.

## Changing a site that already exists

- Read `SCOPE.md`, `course.json` and the last question ids first.
- If other people or sessions edit the same folder, compare the live files with yours before you publish.
- Add, do not renumber. To retire a question that people have answered, put it in a fold (`references/content.md`), so it can come back.
- When the student says "do it the same way as X", reuse the function that makes X. Do not build a second one that looks similar.

## How to report

Tell the student what is now in the site in numbers (lectures, questions by type, papers), what you left out and why, and anything you could not verify. If a paper is missing its answer key, or a slide is unreadable, that belongs in the report and not hidden in a file.
