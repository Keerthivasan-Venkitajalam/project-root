# Plan of the proof

Written and committed before any result existed. The commit that adds this file is the proof of that order.

## What is asked

1. How many planted accessibility failures do our reviewers find, next to axe-core, on the same pages, judged by the same rule?
2. How many false alarms do both raise on pages that are known to be good?
3. Does every check of ours fire on its flaw and stay silent without it?

What is not asked: how many "UX problems" the tool finds. There is no agreed answer sheet for that, so any percentage would be made up.

## Frozen before the run

- The engine is frozen at the commit named in `bench/frozen.json`. Until then it was developed on our own fixtures, three local pages of ours, and single visits to Wikipedia, Hacker News, python.org, MDN and djangoproject.com. None of these is in the test.
- What we knew about the test set at that moment: its size, its 19 categories, the format of `tests.json`, the text of one case ("Inadequate line height used"), the page of another ("Empty button"), and the file names of about ten more. The other cases had not been read. axe-core's rules were known from general knowledge.
- The first full run is written to `bench/results/` and is not changed afterwards. If the engine is improved after seeing results, a later run gets its own file and is called "after tuning" wherever it is shown.

## 1. Planted failures

Set: alphagov/accessibility-tool-audit, commit e9e46115caf55f07a9302a5ee187687870510a09, MIT licence, 142 pages with one planted failure each.

Both tools look at the same loaded page in the same browser (1280 × 800). axe-core 4.14.1 runs with its default rules. Its `violations` count as reports. Its `incomplete` results are counted separately as "asks a person", because they say that axe could not decide.

A failure is **found** when a tool makes at least one report for which both are true:

1. **It says the right thing.** For every case, `bench/cases.json` lists the subjects a report has to be about. For every rule of both tools, `bench/subjects.json` lists the subjects it is about. One of them has to match. Both files are written after the engine is frozen and committed before the first run.
2. **It points at the right place.** The element it names is inside `<main>`, contains it, or is the page itself (`html`, `head`, `body`, `meta`, `title`).

Matches are broad on purpose and the same for both tools: a report about the right subject counts even when the wording is different. Findings that one of our reviewers contradicted are not reports. What we list under "nobody could judge" is not a report.

Every case is published with what each tool said, found or not.

## 2. Known good pages

Set: the list in `bench/good.json`, fixed before the run: the repaired pages of W3C's Before and After Demonstration, examples from the ARIA Authoring Practices Guide, and component examples of the GOV.UK Design System. Each is opened once, both tools look at that one load.

Every report of either tool on these pages is judged by hand: **true** (the page does what the report says and the cited rule applies), or **false alarm**. The judge is the author of the tool, which is a weakness, so each verdict is published with its evidence. Our "worth a look" findings are counted apart, because they do not claim that anyone is hindered.

## 3. Our own checks

`tests/fixtures.ts` holds a page with one flaw and its clean twin for each check. The tests fail if a check does not fire, or fires on the twin.
