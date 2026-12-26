# Content files

Contents: course.json · content.json · texts · questions · summaries · flashcards · writing tasks · demos · folds

Two files hold the whole course. `assets/example` has a small complete course to copy from.

**Texts.** Any text can be a string, or `["English", "Arabic explanation"]`. The second part is written in Arabic, right to left, and appears smaller under the first. The examples below use one language; add the second part when the students read Arabic. Use it to explain, not to translate word for word. Inside a text, `` `code` `` and `**bold**` work.

## app/data/course.json

```json
{
  "id": "net101", "code": "NET101", "title": "Computer Networks",
  "lang": "en", "exam": "Final", "python": false,
  "units": [{"n": 1, "title": "Layers"}, {"n": 2, "title": "IP addresses"}],
  "focus": [9, 10, 11, 12],
  "demo": "n4",
  "mock": {"n": 40, "min": 60},
  "papers": [{"id": "f241", "kind": "final", "title": "Final 241", "tag": "Final", "pdf": "final-241.pdf", "note": "", "tasks": []}],
  "folds": [{"id": "late", "title": "Code writing after the midterm", "what": "Questions that will not come in the final"}],
  "scene": [["port 443", "HTTPS"], ["2^6 - 2", "62"]]
}
```

| key | meaning |
| --- | --- |
| `id` | names the saved progress in the browser. Never change it after sharing |
| `lang` | language of buttons around the questions: `en` or `ar` |
| `exam` | name of the exam on the first page. That page is in Arabic, so write it in Arabic there |
| `python` | turns on "run your code" and "write the code" |
| `units[].n` | the real lecture number. Gaps are fine. `pages` is filled in by build.py |
| `slides` | `false` keeps the slide images out of the site |
| `focus` | lectures already selected in Past finals and Mock exam |
| `demo` | id of the question shown working on the first page. Choose one with a good picture or run |
| `papers[].kind` | `final`, `midterm`, `quiz` or `practice`. Only `final` enters "Past finals" |
| `papers[].pdf` | original file, in `app/papers` |
| `scene` | terms in the background and what clicking each one shows. Latin letters only |
| `examsNote`, `finalsNote` | optional line at the top of those pages |
| `starter` | first code in "run your code" |

## app/data/content.json

```json
{"lectures": {"1": {"cards": [], "traps": []}}, "questions": [], "cards": [], "tasks": [], "demos": []}
```

### Questions

```json
{"id": "n4", "lec": 2, "kind": "mcq", "level": "medium",
 "q": "How many usable hosts are there in `192.168.1.0/26`?",
 "opts": ["64", "26", "30", "62"], "right": 3,
 "why": "32 - 26 = 6 host bits. 2^6 - 2 = **62**.",
 "wrong": {"0": "64 counts the network and broadcast addresses.", "1": "…", "2": "…"},
 "from": {"page": 2, "quote": "Usable hosts = 2^h - 2."},
 "pic": {"t": ["Count the bits, then the addresses"], "b": []}}
```

| key | meaning |
| --- | --- |
| `id` | short, unique, permanent |
| `kind` | `mcq`, `tf` (True/False), `out` (what does this code print), `open` (student writes, then compares) |
| `level` | `easy`, `medium`, `hard` |
| `code` | code shown under the question |
| `opts`, `right` | choices, and the index of the right one, from 0 |
| `answer` | for `open`. Add `"codeAnswer": true` if the answer is code |
| `why` | why the right answer is right |
| `wrong` | for each wrong choice, by index, the mistake that leads to it |
| `from` | the evidence: `page` counts from 1 in the PDF (not the number printed on the slide), `quote` is copied exactly. Add `lec` if it is another lecture's deck. Add `"visual": true` if the evidence is a picture or a scanned page |
| `exam`, `no` | paper id and the question's number in it |
| `img`, `alt` | a picture that is part of the question, path inside `app` |
| `trace` | `true` records the run of `code` step by step (Python) |
| `stdin`, `files` | input lines, and `{"name": "content"}` files the code needs |
| `noRun` | an `out` question whose output cannot be checked by running, such as random or time. Check by hand |
| `pic` | see visuals.md |
| `fold` | hides it until the admin shows it |

### Summaries

`cards`: `{"t": title, "b": text, "code": optional, "page": slide number}`. One idea per card, in the order of the lecture. Two or three sentences. If a card needs more, it is two cards.
`traps`: the mistakes people make in the exam on this lecture, as short texts. Take them from wrong choices in past papers.

### Flashcards

`{"id": "c3", "lec": 2, "q": …, "a": …}`. For an answer that is a list, add `"list": true` and make `a` a list of texts, each one written as `["text"]` or `["text", "Arabic explanation"]`. Cards are for things that must be remembered: definitions, orders, formulas, lists. Things that must be understood are questions.

### Writing tasks (Python)

`{"id": "t1", "lec": 3, "title": "budget(prices, limit)", "prompt": …, "start": "def budget(prices, limit):\n    pass\n", "sol": "…", "tests": [["budget([5, 9], 10)", "[5]"]]}`
Tests are pairs: an expression, and the value it must equal. Include the empty case and one case that breaks the common wrong solution. build.py runs your own solution against them. To list a task under a past paper, put its id in that paper's `tasks`.

### Demos (Python)

`{"id": "d1", "lec": 2, "title": "a loop", "note": "watch the counter", "code": "…"}`. Shown at the top of the lecture, already running. Two to four per lecture, each under 12 lines.

## Folds: hiding without deleting

Add the fold to `course.json`, and `"fold": "late"` to its questions, tasks or cards. They disappear for students and return, with their saved answers, when the owner presses Show in the admin panel. The data file still contains them, so a fold tidies the site. It does not keep a secret.
