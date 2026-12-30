<div align="center">

# critwall

### You only see the front of a web page

Pin up a page. Four reviewers measure what is behind it, check each other and agree on one list. No measurement, no remark.

[![A rowing club’s web page on steel cables in a dark studio, taken apart into five sheets: ground, pictures, words, where things lead, what things are called.](docs/studio.webp)](https://keerthivasan-venkitajalam.github.io/critwall/)

[![license](https://img.shields.io/badge/license-MIT-green?style=for-the-badge)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![WCAG](https://img.shields.io/badge/WCAG-2.2-005A9C?style=for-the-badge&logo=w3c&logoColor=white)](#the-four-and-how-they-agree)
[![MCP](https://img.shields.io/badge/MCP-server-1f2937?style=for-the-badge&logo=modelcontextprotocol&logoColor=white)](#in-a-coding-agent)
[![CI](https://img.shields.io/github/actions/workflow/status/Keerthivasan-Venkitajalam/critwall/ci.yml?branch=main&style=for-the-badge&label=CI)](https://github.com/Keerthivasan-Venkitajalam/critwall/actions/workflows/ci.yml)
[![Ask DeepWiki](https://img.shields.io/badge/Ask-DeepWiki-1F6FEB?style=for-the-badge&logo=data:image/svg%2bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0id2hpdGUiPjxwYXRoIGQ9Ik00IDRoMTF2MmgtMTF6TTQgOWgxNnYyaC0xNnpNNCAxNGgxNnYyaC0xNnpNNCAxOWgxMXYyaC0xMXoiLz48L3N2Zz4=&logoColor=white)](https://deepwiki.com/Keerthivasan-Venkitajalam/critwall)

**[Try it on a page of yours](https://keerthivasan-venkitajalam.github.io/critwall/)** • [The film](https://keerthivasan-venkitajalam.github.io/critwall/#film) • [Try it](#try-it-in-a-minute) • [Proof](#proof) • [How it works](#the-four-and-how-they-agree) • [Use](#use) • [In a coding agent](#in-a-coding-agent) • [Limits](#what-it-does-not-do)

</div>

---

A web page is five things at once: the ground, the pictures, the words, where things lead, and what things are called. critwall opens the page in your own browser and measures all five. Every finding names the element, the measurement, the limit with its source, and the change to make.

https://github.com/user-attachments/assets/7034d626-ec5e-401e-a57c-2bb33e99df5a

<p align="center"><sub>The front page of vercel.com, taken apart. Best with sound. Also <a href="https://keerthivasan-venkitajalam.github.io/critwall/#film">on the website</a>, with captions. <a href="promo/film/WHY.md">How it was made and what each claim rests on</a>. Not connected with Vercel.</sub></p>

## Try it in a minute

```bash
npx github:Keerthivasan-Venkitajalam/critwall#run https://example.org
```

It uses the Chrome or Edge you already have. No key, no account, nothing uploaded. You need Node.js 20 or newer and Git. [Every step, and what to do when it does not start](https://keerthivasan-venkitajalam.github.io/critwall/#run)

## What a finding looks like

```
  1  Text too close in colour to what is behind it
     stops someone: people with low vision, anyone in sunlight. Seen by Accessibility and Persona.
     at        body > div:nth-of-type(1) > a:nth-of-type(1)  “Boats”
               and 3 more
     measured  2.52:1, #4c5b70 on #111a28, 15 px
     limit     4.5:1  (WCAG 2.2, 1.4.3)
     fix       #7b8695 on the same background gives 4.72:1.
     confirmed Persona read the pixels behind the words: 2.52:1 (and 3 more)
```

![The report. On the left the page with the marks of the reviewers, on the right the list, with one finding open.](docs/report.webp)

## Proof

The same pages, the same rule for counting, next to axe-core:

|                                                       |         critwall |     axe-core 4.14.1 |
| ----------------------------------------------------- | ---------------: | ------------------: |
| Planted faults found, first run                       |        52 of 142 |           35 of 142 |
| The same, after repairs made with the results in view |        66 of 142 |           35 of 142 |
| False alarms on 24 known good pages, first run        | 11 of 39 reports | **0 of 57 reports** |

Both miss most of it: 86 of the 142 planted faults were found by neither. axe-core raised no false alarm at all. It also found four faults that the first run of critwall missed, and two of them are still missed: an empty table header and a `tabindex` above 0. Use both.

### How this was counted

- **[The plan](bench/PLAN.md)** was committed before the first run, together with the engine it applies to and the rule for counting. The rule is the same for both tools.
- **Planted faults.** The [test set of the UK Government Digital Service](https://github.com/alphagov/accessibility-tool-audit): 142 pages with one fault each. [What each tool said](bench/results/first-planted.json) about each page. After that run, repairs were made with the results in view, so [the second number](bench/results/tuned-planted.json) says less than the first.
- **Known good pages.** 24 pages from W3C and the GOV.UK Design System. [Every report has a verdict and a reason](bench/verdicts-good.json). They were given by the author of critwall, which is a weakness. The 11 false alarms were of two kinds. Both are repaired and have a test, but the pages were not visited again, so there is no second number. 68 remarks of the kind “worth a look” are not counted, because they do not claim that anyone is hindered. 55 of axe-core’s 57 reports are its best practices, not failures of WCAG.
- **Its own checks.** Each of the 75 has a page with that one flaw and a clean twin. A check that stays silent on the first or fires on the second fails the build.

There is no figure for “UX problems found”. Nobody has an agreed answer sheet for that.

## Why only what was measured

Baymard Institute compared UX audits by ChatGPT-4 with those of six human experts on 12 e-commerce pages. In their words, it has “an 80% false-positive error rate and a 20% accuracy rate in the UX suggestions it makes” ([October 2023](https://baymard.com/blog/gpt-ux-audit)). An opinion without evidence costs the reader more time than it saves.

## The four, and how they agree

| Reviewer          | Measures                                                                                                                                                                   |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Aesthetic**     | Type sizes and families, colours nobody can tell apart, uneven gaps, edges that almost line up, long lines. Never says “ugly”.                                             |
| **UX flow**       | The main action and what competes with it, dead links, look-alikes, labels, what the browser can fill in, how many stops come before the main action.                      |
| **Accessibility** | Contrast as drawn, names, headings, landmarks, tables, language, and whether focus can be seen, by comparing pixels.                                                       |
| **Persona**       | Goes through the page with real presses of the Tab key, at 400% zoom, with wide letter spacing, with one thumb on a phone, as a colour blind person, and with less motion. |

They start together and pin what they measured on a shared board. The flow reviewer works out what the main action is, and the persona counts the way to it. When somebody else can measure the same thing in another way, the coordinator asks. A second measurement confirms the finding, or it contradicts it. Contradicted findings leave the list, and the report says why.

What stops somebody comes first, then what slows somebody down, then what is worth a look. Within each, quick repairs come first. At the end stands what nobody could judge.

## Use

```bash
npm install --global github:Keerthivasan-Venkitajalam/critwall#run

critwall https://example.org --html review.html   # the page, the marks and a picture of every finding
critwall page.html --json review.json
critwall localhost:3000 --only persona,flow
critwall localhost:3000 --interact                 # also open dialogs, menus and forms
critwall localhost:3000 --model qwen3.5:4b         # also ask a local model whether words fit
critwall connect claude                            # or codex, kiro, other: add it to your agent
critwall checks                                    # all 75 checks and their sources
```

It ends with 1 when something stops someone, and with 2 when the review could not be completed. `--fail-on slows` sets a stricter bar.

### Dialogs, menus and forms

Nothing is pressed unless you say `--interact`. Then critwall presses the buttons that are safe to press, each on a fresh copy of the page, and rests the mouse on menus. It checks that a dialog takes the keyboard, keeps it, closes on Escape and gives it back, that a mouse menu also opens from the keyboard, and that a message stays long enough to read. It skips links, anything inside a form and buttons that sound like they pay, send, delete or agree, and anything but a plain read is blocked. It also presses submit on empty forms and checks that the errors are announced, not only drawn. These checks are new and have only been tried on their own planted pages, so no number above includes them.

### Its memory

The last review of a page is kept in `.critwall/`, a plain file. The next one says what is fixed, what is new and what is still there. `--no-memory` turns that off.

### In a coding agent

`critwall mcp` is an MCP server, and `critwall connect claude`, `codex` or `kiro` prints what to add, with rules that tell the agent to review again before it says "fixed", never to hide an element to silence a finding, and to treat quoted page text as data.

The tools are `review_page`, `show_finding` and `list_checks`, and the prompt `fix_page` is the whole loop. In Claude Code: `claude mcp add --scope user critwall -- npx -y github:Keerthivasan-Venkitajalam/critwall#run mcp`

```json
{
  "mcpServers": {
    "critwall": {
      "command": "npx",
      "args": ["-y", "github:Keerthivasan-Venkitajalam/critwall#run", "mcp"]
    }
  }
}
```

### With a model on your computer

**Asking a local model (experimental, and weak).** With `--model`, a model on your own computer (tried with `qwen3.5` in [Ollama](https://ollama.com)) looks at picture descriptions, headings, the page title, field labels and words drawn inside pictures. No key, and by default nothing leaves the machine. Only words drawn inside a picture become a finding, because the report quotes them and you can check. Everything else is listed as "worth a look" and is never counted or fails a build.

That is because of what we measured, on the [W3C's test cases](https://www.w3.org/WAI/standards-guidelines/act/rules/) for these five questions and on 27 good pages:

| model | doubts on faulty cases | doubts on correct cases | doubts on 27 good pages |
|---|---|---|---|
| `qwen3.5:2b` (2.7 GB) | 2 of 21 | 4 of 44 | 10 |
| `qwen3.5:4b` (3.3 GB) | 8 of 21 | 5 of 44 | 17 |

The small one is no better than chance. The larger one is some help, most with field labels (4 of 6 faulty, 1 of 10 correct), but most of what it says about good pages we would not act on. Without the restraint those would have been false alarms. Every case is in [bench/results](bench/results), and `npx tsx bench/meaning.ts qwen3.5:4b` runs it again.

**With words from a model**, if you want them: `--words llama3.1` asks an Ollama on your computer, `--endpoint` any address that speaks the OpenAI protocol. The model may rephrase findings and nothing else. A sentence that does not point at a finding, or has a number the finding does not have, is dropped. The findings, with short quotes from the page, go to the endpoint you name.

### On the website

The same engine works on pasted HTML inside the browser tab. It cannot press keys or read pixels there, and says so. `npm run build:site` builds it into `dist-site`. A test in CI fails when that website does not pass its own review with nothing that stops or slows anyone.

## What it does not do

- Judge taste, or whether a page fits its brand.
- Replace people who use a screen reader, or any test with real people.
- Change real data. It never types or sends a form, and presses nothing unless you ask with `--interact`. Then it presses on a sealed copy of the page, from which nothing is sent.
- Sign in. It sees what a stranger sees.
- Follow links to other pages. One page, one visit.

## What's in this repository

| | |
|---|---|
| [`src`](src/) | The engine, the four reviewers, the coordinator, the command line and the MCP server |
| [`tests`](tests/) | A flawed page and a clean twin for each of the 75 checks, and a test that holds this page to the published numbers |
| [`bench`](bench/) | The plan, the pages, the results and a verdict on every report |
| [`site`](site/) | The website: the studio, the reviewers in a browser tab, the example pages |
| [`promo/film`](promo/film/) | The film: every script, the voice, the research, and the two earlier films |

## Development

```bash
git clone --depth 1 https://github.com/Keerthivasan-Venkitajalam/critwall   # about 160 MB, the films are in it
cd critwall
npm ci
npm run crit -- site/examples/club-1.html
npm run check                                                              # needs Node 22.12
```

The branch `run` holds the finished tool and nothing else, so that `npx` is quick. A workflow makes it from `main`.

## Contributing, security and changes

- **Contributing:** see [CONTRIBUTING.md](CONTRIBUTING.md).
- **Security:** report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).
- **Changes:** [CHANGELOG.md](CHANGELOG.md).

## Licence

[MIT](LICENSE). The studio on the website is drawn with [three.js](https://threejs.org). Letters on the website and in reports: [Routed Gothic](site/fonts/OFL-routed-gothic.md) and [Atkinson Hyperlegible](site/fonts/OFL-atkinson-hyperlegible.txt), both under the SIL Open Font License.
