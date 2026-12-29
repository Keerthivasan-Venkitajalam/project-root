# Changelog

The format follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

The project starts again as critwall (1.0.0, not released yet). The idea is the same: a coordinator and four specialists look at one design together, share what they see and agree on one answer. What changed is that they may only say what they measured.

### Added

- A new website: the studio of the film, live. A page hangs on cables and comes apart while you scroll, and each reviewer goes over it with its own instrument. With reduced motion or without a graphics card it shows pictures instead. It has the film, a guide for running critwall on your own computer, the setup for coding agents, and every check and option.
- `npx github:Keerthivasan-Venkitajalam/critwall#run`: the finished tool on a branch of its own. It takes about ten seconds. The full repository, with its films, took more than four minutes.
- `critwall connect` writes a setup that goes through `npx` when critwall itself was started that way.
- The example pages of the rowing club have a night look. Their faults are the same.
- Nothing is measured while it is still fading in. The page is scrolled through once and every movement that ends comes to its end first. Before, a grey of about 5:1 was read as 1.93:1 halfway through a fade.
- One fault in many places is one finding with all its places. A calendar with 671 unlabelled days was 671 findings. Tooltips that wait for the mouse are not reported at all.
- Links that share their words are counted as links, not as addresses.
- The website plays its film. Its own content policy had blocked it.
- A film in [promo/film](promo/film): the front page of vercel.com, taken apart into its layers, and what each of the four reviewers is there for. The report no longer lets the reviewer tabs run over the list in a middle sized window.
- One engine that runs inside a real page: 75 checks by four reviewers (aesthetic, UX flow, accessibility, persona). Every finding names the element, the measurement, the limit with its source, and the change to make.
- `--interact`: presses safe buttons with real keys and rests the mouse on menus, to check that dialogs take, keep and return the keyboard and close on Escape, that mouse menus open from the keyboard too, and that messages stay long enough to read. Off by default.
- `--model` (experimental): a local model finds words drawn inside pictures and hands over doubts about descriptions, headings, titles and labels, which are never counted. On the W3C test cases the doubts of a 2 GB class model were no better than chance, and a 4B model's fell on 8 of 21 faulty and 5 of 44 correct cases.
- With `--interact`, forms sent empty are checked for errors that are only drawn and never announced.
- `critwall connect claude|codex|kiro|other`, an MCP prompt `fix_page`, and rules for agents that use the results.
- A coordinator that runs the four at once over a shared board, merges what is the same, asks a second reviewer to measure in its own way, takes contradicted findings off the list and says why, and ranks by who is stopped and how hard the repair is.
- A command line that uses the Chrome or Edge you have, with a report as one HTML file, JSON, exit codes for a build, and a memory: a second review says what is fixed, new and still there.
- An MCP server over stdin and stdout: `review_page`, `show_finding`, `list_checks`.
- A website where the reviewers work on an example or on pasted HTML, inside the tab.
- `--words`: a model may rephrase the findings. A sentence that does not point at a finding, or has a number the finding does not have, is dropped. Off by default.
- Pages that send you on by themselves are followed, and the one they end on is reviewed.
- Text from a reviewed page cannot steer a terminal, and a report runs no script but its own.
- A comparison with axe-core on 142 pages with planted faults and 24 known good pages, with the plan committed before the first run, and every verdict published.

### Removed

Everything below was never finished or never needed for a design review. The last commit that has it is `6a50c6f`.

- The Python agents that asked OpenAI for an opinion. They needed a paid key and could not show what an opinion was based on.
- The Zig server. It did not build: `docker-compose` copied a `build.zig` that was never in the repository, and with Zig 0.11 the build stopped at `addImport` ([issue 1](https://github.com/Keerthivasan-Venkitajalam/critwall/issues/1)). With the server gone, the reason for that issue is gone.
- Redis, the Solana program, Docker Compose, Prometheus, the deployment workflow and the React page. The memory is now a plain file next to your work.
- Claims in the README that nothing in the repository backed up.
