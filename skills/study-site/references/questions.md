# Questions people can trust

One wrong answer key costs more trust than fifty good questions earn.

## Where questions come from

1. **Past papers first**, word for word, with the paper's name and number. Fix only typing mistakes that change nothing. Never rewrite one to make it "better".
2. **Then your own**, to cover each slide that carries an idea. Mark nothing as a past question unless it is one.

If a paper has no key, solve it from the slides. If two sources disagree, keep the question, use the answer the slides support, and tell the student which question it was.

## How many

Follow the material, not a target. A lecture usually gives 15 to 35 questions: about one third easy, half medium, the rest hard. Stop when the next question repeats an idea already asked. Questions that differ only by a number belong together only if the numbers test different cases.

## Writing one

- Ask about one thing. A student who knows it should be able to answer before reading the choices.
- Test use and difference, not wording: "which one fits this case" is better than "what is the definition of".
- Every wrong choice is a real mistake: the off-by-one, the neighbouring term, the step done in the wrong order. If you cannot say what mistake leads to it, replace it.
- Same length and same grammar for all choices. The longest one must not usually be the right one. Spread the right positions.
- Avoid "all of the above", double negatives and trick wording, unless it is a past question.
- Use the slide's own terms. If the slide says "segment", do not write "chunk".

## Explaining one

- `why` starts with the reason, not with "the correct answer is B". The site already shows that.
- `wrong` speaks to the person who chose it: what they probably thought, and where it breaks. "This is the order at the receiver, going up."
- One to three short sentences. For calculations, show the numbers.
- Do not refer to choices by letter.

## The gate

A question enters the site only if all of these are true:

1. It is inside SCOPE.md.
2. It has a slide, an exact page and an exact quote or a named figure.
3. The answer follows from that quote without outside knowledge.
4. Exactly one choice is right, also for a reader who is looking for a second one.
5. The wrong choices are wrong by the slides, not only by your opinion.
6. For code, the answer is what Python printed.
7. The explanation agrees with the quote.
8. A second review was done.

If it fails, give it a reason and fix or drop it: out of scope, no direct evidence, ambiguous, wrong answer, needs a look at the slide. Do not keep it "for now".

build.py checks 2 and 6, and the shape of the rest. The others are yours.

## The second review

Do it after finishing a lecture, as if someone else wrote the questions:

1. Read only the question and choices. Answer it from the slides before looking at `right`.
2. If your answer differs, or you hesitate between two, the question has a problem. Do not argue for the first version.
3. Try to defend each wrong choice. If you can, the stem is missing a condition.
4. Read `why` and `wrong` again next to the slide.

Say in your report how many you changed or dropped in this pass. Zero in a whole course usually means the review was not real.

## When a student reports a question

Check the slide first, then the question. If the student is right, fix it with the same id, search for the same mistake in similar questions, and tell them. If they are not, the explanation was not clear enough, so improve it.
