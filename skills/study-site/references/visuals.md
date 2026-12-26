# Explanations that show how

A picture appears after the student answers, inside the question. It builds piece by piece, and the final answer comes last. The student sees how the answer is reached, and does not receive it at once.

Write it in the question's `pic`:

```json
"pic": {
  "t": ["Count the bits, then the addresses", "عد البتات، ثم العناوين"],
  "b": [{"k": "tab", "h": [["step"], ["result"]], "r": [[["host bits"], ["6"]], [["2^6 - 2"], ["62"]]]}],
  "a": [0, "62"]
}
```

`t` is the idea in one line, not a label ("The frame is always last", not "Diagram of layers"). `b` is one or two blocks. `a` is the answer: `[0, text]` for an answer, `[1, text]` for program output.

## Choose the block by what the question asks

| the question asks | block | shape |
| --- | --- | --- |
| how a result is calculated | `tab` | `h`: headers, `r`: rows, both made of texts. `on`: rows to stress, `cap`: title |
| which things pass a test | `pick` | `i`: items, `y`: 1 or 0 for each, `o`: what stays. For a change instead of a test: `m`: new values. `h`: title |
| what happens in which order | `flow` | `n`: `[kind, en, ar]` |
| the difference between two things | `vs` | `c`: `[kind, [title, ar], [[line, ar], …]]` |
| which choices or branches survive | `path` | `r`: `[y, n or x, text, note, ar]` for yes, skipped, wrong |
| what each part of an expression means | `ana` | `p`: `[part, en, ar]` |
| who overlaps, waits or answers whom | `time` | `r`: `[lane, [[label, start, length, kind], …]]` |
| what two groups share | `venn` | `a`, `m`, `b`: left only, middle, right only. `n`: two names, `on`: shaded parts such as `"am"`, `op`: expression, `o`: result |
| inside or outside a range | `num` | `lo`, `hi`, `x`: 1 if outside is what we want |
| positions in a text or list | `cells` | `c`: cells, `h`: `[from, to, kind]`, `h1`: title, `s`: 1 for letters, `neg`: 1 for negative numbers |
| does a pattern match | `rx` | `r`: `[text, [[from, to, kind], …], 1 or 0, note, ar]` |
| names that point to values | `mem` | `r`: `[[names], value, note, ar]` |

Kinds are colours: `yes`, `no`, `now`, `old`, or `""`.

Examples for non-programming courses: critical path in project management is a `time` with the critical tasks as `yes`; normal forms are two `tab` blocks, before and after; SQL `WHERE` is `pick`; a join is `venn`; an accounting entry is `tab`; a legal test with conditions is `path`.

## Rules

- The picture must use **this** question's numbers and words. If you could paste it under another question, it is decoration.
- Skip it when there is no "how". A pure definition is served by the highlighted slide.
- Few pieces: three to six. The student watches each for about three seconds.
- Do not put a second box beside the run or repeat the same information in two places.
- Arrows only when they mean something, and never crossing.

## Programming courses

Put `"trace": true` on a question with `code`. build.py runs it in real Python and records every line. The player then shows the current line, the variables, what each name points to, the working inside a line (which items a condition compared, how an expression became a value), and the output. It explains itself in English and Arabic. "Guess first" asks the student to predict the next step.

A run without a `pic` draws one from what really happened. That is good for loops, conditions and lists. Write your own when the point of the question is something else, and connect it to the run:

```json
"pic": {"l": 1, "t": ["`b = a` makes no copy", "`b = a` ما تنسخ"],
  "b": [{"k": "mem", "r": [[["a", "b"], "[1, 2, 3]", "one list, two names"], [["c"], "[1, 2, 3, 4]", "a new list"]], "at": [[2, 0, 1], [3, 0, 1]]}],
  "a": [1, "[1, 2, 3] 4"]}
```

`"l": 1` means linked. `at` has one entry for each piece: `[step, part, parts]`. Step counts from 0 in the recorded run, and the piece appears when that step is reached. `[2, 0, 1]` is "when step 2 is done"; `[2, 0, 3]`, `[2, 1, 3]`, `[2, 2, 3]` spread three pieces over the working of step 2. Play it in the browser and adjust until picture and run move together.

Runs stop at 400 steps. Keep example code short, with small numbers.

For another programming language there is no recorder. Use `flow`, `tab`, `mem` and `path`, and check the output by running the code yourself.
