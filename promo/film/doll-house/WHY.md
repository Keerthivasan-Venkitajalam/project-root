# Why the film is the way it is

## What was asked for

A film for critwall with a real website, all seven pages of keerthivasan.site, which belongs to the maker of critwall. The first version ([first-cut/](../first-cut)) was one flat minute of paper on a wall. The answer was that it looked like slop next to the other films. That was fair: it explained the tool and showed neither a person nor a place. Then two more wishes: every page gets its turn, and the real pages are to be seen in detail.

## The idea

You know your own website the way you know your own house. You do not see the door without a handle, because you never use that door. critwall sends in four strangers.

| In the film | Why |
|---|---|
| A doll's house, cut open | Seven pages, seven rooms, seen at once and one at a time |
| Four wooden inspectors | The four reviewers. A blue ruler measures what is seen, a lantern finds the way, headphones with closed eyes listen, and the green one carries a Tab key and is somebody else each time |
| One joke in every room | A fault in a page is abstract. A magnifying glass behind a padlock is not |
| Then the real page, full size | The joke is only allowed because the real thing follows at once, with the real element marked |
| Yellow notes: measured, limit, fix | The form of every finding in critwall. No measurement, no remark |
| A metronome that nobody can stop | The page keeps moving when the visitor has asked for no movement. The music has had the metronome's tempo from the first second. In that room the music goes and the ticking stays |
| "Is it beautiful? No idea." | critwall does not judge taste, and says so |

## Made, not generated

The house, the people and the furniture are written in code and lit by a small renderer: each picture is the average of up to 120, with the light, the lens and the moment slightly moved each time. That gives soft shadows, depth and motion blur. The sound has no samples. Fonts: Routed Gothic, Atkinson Hyperlegible Next and Mono, those of the website and the report, licences in [fonts/](fonts).

## What each claim rests on

Reviews in [research/](research), made on 29 December 2026 with `--interact`. Positions, Tab stops and clicks in [pages/real/](pages/real), taken the same day in Microsoft Edge. The site may have changed since.

| Page | The film says | Where it comes from |
|---|---|---|
| `/` | 5 cards nobody can Tab to, one click opens them | `pages/real/index.json`: 21 presses of Tab, none in a card, from "GitHub" straight to "All 36". The click is a real one, and so is the picture after it |
| `/home` | `user-scalable=no` | The page's own viewport tag, shown in full. The springing back is drawn. Some phones ignore this tag, so the note says "no zooming allowed", not "nobody can zoom" |
| `/about` | Shows "cd about", named "About page" | `pages/real/about.json` and rule `label-in-name`. Tried by measuring the name, not with voice control |
| `/projects` | 44 places, up to 45 px gone at 400% | `research/projects.json`. The picture at 400% is the real page at 320 pixels wide |
| `/feats` | 11 links, all "View Details", ten places | `pages/real/feats.json`: 11 links, 10 different addresses |
| `/resume` | Runs for ever with reduced motion asked for | `pages/real/resume.json`: three endless animations. The pictures were taken with the setting on |
| `/terminal` | 12 presses of Tab, still here | `pages/real/terminal.json`: the focus after each press, and a picture after each press |

## What went wrong on the way

- The front page first gave 689 findings, 671 of them the hidden labels of a calendar. They were one cause, and invisible until the mouse is on them. critwall now reports one fault in many places once, and leaves waiting tooltips alone.
- An earlier cut showed a contrast fault that was not there: critwall had measured in the middle of a fade. critwall now waits for movement to end.
- The first note for `/projects` said 38 px. The longest is 45.
- critwall said "10 links" for `/feats` because it counted addresses. There are 11 links. Fixed in critwall too.

## Left out

- **How many faults critwall finds.** On the planted-fault test it finds more than axe-core but raises false alarms where axe-core raises none. The README gives both together. Half of that pair would not be honest in a film.
- **The model.** It is experimental and adds little.
- **The phone number and the mail address.** They are on the pages, and blurred here.
