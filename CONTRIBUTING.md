# Contributing to critwall

## Set up

```bash
npm ci
npm run crit -- site/examples/club-1.html   # review a page from source
```

You need Node 22.12 or newer for the tests, and Chrome, Edge or Chromium. No browser is downloaded.

## A new check

A check may only say what it measured. It needs:

- an entry in `src/rules.ts` that names who is hindered, how hard the repair is, and the source of the limit,
- a measurement in `src/page/`, returned with the element, the number, the limit and the change to make,
- a page with that one flaw and its clean twin in `tests/fixtures.ts`. The test fails when the check is silent on the flaw or fires on the twin.

If another reviewer can measure the same thing in a different way, add its answer in `src/reviewers/`. A finding it contradicts leaves the list.

`bench/results/first-*.json` is the frozen first run. It is never changed. A run after changes gets its own label (`BENCH_LABEL`).

## Before you open a pull request

`npm run check` runs what CI runs: lint, types, build, website and all tests with coverage. `npm run format` formats.

- One topic per pull request, with a test that fails before the change and passes after it.
- Update `CHANGELOG.md` under **Unreleased** for anything a user would notice.
- Sign off every commit (`git commit -s`). By signing off you certify the [Developer Certificate of Origin](https://developercertificate.org/).

For security problems, see [SECURITY.md](SECURITY.md).
