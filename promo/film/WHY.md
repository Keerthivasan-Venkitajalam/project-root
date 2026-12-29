# Why the film is the way it is

## What was asked for

A film for critwall, after three others, using a real website: all the pages of keerthivasan.site, which belongs to the maker of critwall. The first idea was another project's page. It was dropped on request.

## The idea

A design school "crit": work is pinned on a wall and people walk up and mark it. The name says so. Seven pages are pinned up, and four grease pencils, one for each reviewer, mark them.

| In the film | Why |
|---|---|
| One camera move, no cuts | It is one wall. Every other film here cuts between scenes |
| Square, 30 frames a second | The others are two portraits and one 4:3 |
| Plaster, tape, white-bordered prints | A studio wall in daylight |
| Four colours of grease pencil | The same four reviewers as in the report |
| White cards with measured, limit, fix | No measurement, no remark |
| Keycaps that go down while nothing moves | A keyboard trap can only be shown by trying |

## What each claim rests on

The reviews are in [research/](research), made on 29 December 2026 with `--interact`. The site may have changed since.

| The film says | Where it comes from |
|---|---|
| Seven pages | The sitemap: `/`, about, projects, feats, resume, home, terminal |
| Tab goes in and does not come out, nor Shift and Tab | `research/terminal.json`, rule `keyboard-trap`. Also tried by hand in Edge: 24 presses of Tab, 9 of Shift+Tab, and Escape, all stayed in the input |
| 4.42 to 1, needs 4.5 | `research/index.json`, rule `contrast`. `#7a7367` on `#faf8f3`, worked out again by hand from the two colours |
| Shows "cd about", named "About page" | `research/about.json`, rule `label-in-name`. "Voice control may not find it" is why WCAG 2.5.3 exists; it was not tried with voice control, so the film says "may" |
| Six of seven pages tell a phone not to zoom | `zoom-blocked` in home, about, projects, feats, resume and terminal. Not on the front page |
| 13, 13, 21, 66, 32, 12, 17 | Findings per page in the same files. One cause can count many times: 44 of the 66 are the same "cut off at 400% zoom" |

## Left out

- **A false alarm.** critwall reported the grey text at the foot of the terminal page as 1.93 to 1, read from pixels. Two more runs said 2.34 and 2.19, and the page sets `#888888`, about 5 to 1, which passes. The first cut of the film showed it. It was taken out. The reading from pixels needs looking at.
- **Words cut off at zoom.** critwall measured it on the projects page, but a photograph at phone width did not show it in a way a viewer could check.
- **How many faults critwall finds.** On the planted-fault test it finds more than axe-core but raises false alarms where axe-core raises none. The README gives both together. Half of that pair would not be honest in a film.
- **The model.** It is experimental and adds little.

## The sound

No samples. `sound.mjs` works out pencil, tape, keys, cards and a slow chord from the same list of moments as the picture. The chord turns sour while the keyboard is stuck.

## The fonts

Routed Gothic, Atkinson Hyperlegible Next and Mono, the ones of the website and the report. Their licences are in [fonts/](fonts).
