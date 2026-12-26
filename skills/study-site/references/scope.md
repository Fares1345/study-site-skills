# Scope: what is in, what is out

A study site fails quietly when it teaches things the exam does not cover. Settle this before writing.

## Read the material first

1. List every file: lecture number, title, number of pages, language.
2. Read each deck fully, including pictures and tables. Text extraction misses text inside images, so render those pages and look at them.
3. For every past paper note: year or term, midterm or final, number and kind of questions, whether it has a key.
4. Look for what the papers repeat. A topic asked in four finals deserves more questions than one never asked.

## Then ask, briefly

Ask only what the files do not answer. Usually three questions are enough:

- Which lectures are in this exam? (Skipped numbers are normal: 2-6 and 9-12.)
- Are there kinds of question that will **not** come? For example "code writing only from the first half" or "no definitions".
- Is anything in the slides cancelled by the teacher?

Repeat the answer back in one or two lines. Misreading scope is the most expensive mistake here: it touches every page.

## Write SCOPE.md in the site folder

```
# Scope
Exam: final, 12 January
In: lectures 2-6, 9-12
Code writing: lectures 2-6 only. Lectures 9-12 come as choice and output questions.
Out: lecture 1, lectures 7-8, anything not on a slide
Papers: 4 finals, 1 midterm (2 without a key)
Decisions:
- 3 Dec: file-writing tasks are not in the final. Hidden, not deleted.
```

## Rules that follow from it

- Outside the slides means out, even when it is true and useful. The student can ask for an exception.
- A past-paper question about something no longer taught stays in its paper with a note, and does not enter practice.
- Keep "will not come" separate from "delete". Hide it with a fold (see content.md). Teachers change their minds.
- Keep the original papers untouched. If you offer one as a PDF, it is the original file.

## Other people's work

Slides and papers belong to the teacher or the university. The built site contains images of the slides, and a published site can be opened by anyone with the link. Tell the student this once, before publishing. If they are not allowed to share them, set `"slides": false` in course.json and build again. The page images are removed, and the quote still shows under the answer.
