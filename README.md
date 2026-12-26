# study-site: a study website for any course

A skill for Claude that turns your lecture slides and past papers into a complete study website. The method comes from three sites I built for my own courses in project management, Python and data management.

## What you get

- A summary of each lecture, with the mistakes people usually make in the exam
- Explained questions: why the answer is right, why *your* choice was wrong, and the sentence highlighted on its slide
- Pictures that build up step by step, chosen to fit each question
- For Python courses: code that runs line by line and shows memory, plus a place to write your own code and have it checked
- Flashcards, timed mock exams, past finals on their own page, and a review of your mistakes
- An admin panel: visitors, the questions people miss most, reports, a notice, pausing the site, and hiding sections
- Phone and desktop, light and dark

The site's menu and admin panel are in Arabic. Questions and explanations can be in English, Arabic or both.

## Install

In Claude Code:

```
/plugin marketplace add Fares1345/study-site-skills
/plugin install study-site@study-site-skills
```

Or download `study-site.skill` from [Releases](https://github.com/Fares1345/study-site-skills/releases) and add it in Claude's skill settings. Claude Code works best, because it can run, check and publish the site.

You need Python 3.10 or newer, Node.js 22, and `pip install pymupdf pillow`.

## Use

Put your slides and past papers in a folder, open Claude Code there, and say something like:

> Build me a study site for my networks course from these slides. The final covers lectures 5 to 11, and there are no definition questions.

Then keep going in plain words:

> Start with one lecture so I can see it first.

> This question is not clear. Show how the answer is reached.

> Make a section for past finals only.

> Publish it.

## Getting good results

1. Say what is in the exam, and what is not, at the start.
2. Give it past papers. They show what gets repeated.
3. Let it finish one lecture, and review that before it does the rest.
4. When something is off, say exactly what you want. An example helps most.
5. Read the questions yourself. The checks below catch many mistakes, but they cannot promise that every question is correct.

## What is checked for you

- Every quote is searched for on its slide. Evidence that is a picture is flagged for you to check.
- The answers to "what does this print" questions are compared with real Python output.
- Every code-writing task is tested against its own solution.
- Question ids cannot disappear by accident, so students keep their progress.

## Try the example

No slides needed. Clone this repository and run:

```
python skills/study-site/scripts/new_site.py demo --id net101 --code NET101 --title "Computer Networks" --example
python skills/study-site/scripts/build.py demo
cd demo
npm install
npm run dev
```

Then open http://localhost:4325.

## Other skills I use

`study-site` works on its own. These are the other skills on my machine. After you add this marketplace, install any of them the same way:

```
/plugin install impeccable@study-site-skills
```

Start with `frontend-design` and `impeccable`. Installing everything at once gives Claude too many choices and uses up context.

**Design**

| skill | what it does | by |
| --- | --- | --- |
| `frontend-design` | Distinctive visual design that avoids template looks | [anthropics/skills](https://github.com/anthropics/skills) |
| `impeccable` | Design, critique, audit and polish an interface | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) |
| `awwwards` | Build award-level websites from one line | [juliobsz/skills](https://github.com/juliobsz/skills) |
| `jury` | Score and review a website without changing it | [juliobsz/skills](https://github.com/juliobsz/skills) |
| `ui-ux-pro-max` | UI and UX design knowledge | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) |
| `web-design-guidelines` | Review an interface against web design guidelines | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) |
| `extract-design-system` | Extract a design system from a website | [arvindrk/extract-design-system](https://github.com/arvindrk/extract-design-system) |
| `motionsites-web-builder` | Cinematic websites and landing pages from MotionSites designs | [Motionsites-AI/claude-skill](https://github.com/Motionsites-AI/claude-skill) |

**Motion and 3D**

| skill | what it does | by |
| --- | --- | --- |
| `gsap-skills` | Official GSAP animation skills | [greensock/gsap-skills](https://github.com/greensock/gsap-skills) |
| `threejs-skills` | Three.js basics for 3D scenes | [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills) |
| `threejs-graphics` | Advanced Three.js graphics: water, sky, terrain, light | [scottstts/Threejs-Awesome-Graphics-Agent-Skills](https://github.com/scottstts/Threejs-Awesome-Graphics-Agent-Skills) |

**Writing and understanding**

| skill | what it does | by |
| --- | --- | --- |
| `humanizer` | Make AI-sounding text read naturally | [blader/humanizer](https://github.com/blader/humanizer) |
| `graphify` | Turn code or documents into a knowledge graph | [Graphify-Labs/graphify](https://github.com/Graphify-Labs/graphify) |

**Code security**

| skill | what it does | by |
| --- | --- | --- |
| `fp-check` | Check whether a reported security bug is real | [trailofbits/skills](https://github.com/trailofbits/skills) |
| `sharp-edges` | Find error-prone APIs and risky configuration | [trailofbits/skills](https://github.com/trailofbits/skills) |
| `supply-chain-risk-auditor` | Audit the risk of dependencies | [trailofbits/skills](https://github.com/trailofbits/skills) |
| `variant-analysis` | Find similar bugs across a codebase | [trailofbits/skills](https://github.com/trailofbits/skills) |

Also useful: [rea](https://github.com/morluto/rea) for studying how an app works. Install it from its own page.

I did not write these. They belong to their authors, download from the original repositories, and keep their own licences. Nothing is copied here. They can change at any time, so look at a skill before you install it.

## Before you publish

Slides and past papers belong to their authors. Make sure you may share them, or tell Claude to keep the slide images out of the site.

## License

MIT for the files in this repository. The Alexandria and JetBrains Mono fonts are under the SIL Open Font License 1.1, and CodeMirror is under MIT. Their licence files are next to them. Python in the browser is loaded from the Pyodide CDN.
