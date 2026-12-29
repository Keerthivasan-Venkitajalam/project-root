# Why the film is the way it is

## What was asked for

The film before this one ([doll-house/](doll-house)) reviewed a portfolio. It broke in many places, and that was the trouble: a page that breaks everywhere says more about the page than about the reviewers. The wish was a beautiful website that real people run in production, with many layers, and a clear answer to one question: what is each of the four reviewers for?

## Why vercel.com

Six well made sites were reviewed first: Vercel, Linear, Apple, Stripe, Figma and Notion. Vercel's front page had nine notes on 106 controls. Among them was one small, true find for each of the four reviewers, and there was one real disagreement between two of them. That is what the film needed.

## The idea

You only see the front of a page. Behind it are its words, where its links lead, what things are called, and who can use them. Each reviewer looks at another layer, so each one gets another instrument.

| In the film | Why |
|---|---|
| The real page, seven metres tall, on steel cables | It is a good page and is treated like one: hung, lit, looked at closely |
| It comes apart into five sheets | These are the page's own layers, photographed one at a time, not drawn |
| Aesthetic: a measuring bar with blue light | What do you see? The light pulls two whites apart that no eye can tell apart |
| Flow: a thread from every visible link | Do you get there? 97 links, 89 places, each on the board |
| Accessibility: a frame that switches the picture off | What if you can't see it? Only the names stay, set where they stand on the page |
| Persona: somebody else three times | What if you're someone else? No mouse, wider letters, bright sun |
| Two of them disagree | That is what a second reviewer is for. Eight remarks are taken back |
| Four instruments in the music | Glass, a plucked string, a reed, a felt piano. In the disagreement two of them are a semitone apart. At the list all four play at once |

## What each claim rests on

critwall's reviews are in [research/](research). [verify.mjs](verify.mjs) measured the same things again without critwall, results in [site/facts.json](site/facts.json).

| The film says | Where it comes from |
|---|---|
| Two whites, 1 apart, the eye needs 2 | `#fafafa` and `#ffffff`. The 2 is critwall's own limit, not a standard. The blue view exaggerates the difference so that it can be seen |
| 97 links, 89 places | [layers/facts.json](layers/facts.json): the links that are visible when the page opens. With closed menus critwall counts 137 links |
| "Deploy now" goes to `/signup` and to `/new` | The addresses of the two links. It may be on purpose. That is why it is only "worth a look" |
| Agents and Sandbox can be read out, Backends has no name | Everything inside the Backends card is hidden with `aria-hidden`. It has an `aria-description`, "Vercel Backends". Some screen readers say that, so the film does not claim that nothing is said |
| 106 presses of Tab, no dead end, "Deploy now" at 11 | Real presses in Microsoft Edge, `stops` in `site/facts.json` |
| Wider letters: 37 px gone | Letter and line spacing of WCAG 1.4.12. The picture is the real card with that spacing |
| "New" at 4.46 : 1 | `#0068d6` on `#e2ecfb`, 12 px, limit 4.5 : 1. The sunlight in the picture is drawn |
| Eight places, eight rings | Accessibility doubted that the focus can be seen. Persona pressed Tab and compared pictures. The rings in the film are photographs of the page: [layers/](layers) `ring-0` to `ring-7` |
| 73 times over nine pages | Doubts taken off the list by a second measurement, summed over [research/](research) |
| Nine notes: 1 stops, 3 slow, 5 look | `research/front.json` |

## Made, not generated

The studio and the instruments are written in code and lit by a small renderer: each picture is the average of about a hundred, with the light, the lens and the moment slightly moved. The sound has no samples. Fonts: Routed Gothic, Atkinson Hyperlegible Next and Mono, licences in [fonts/](fonts).

## The voice

The recording is 1:55, the film 2:52. Every phrase waits for its picture: "the last line is gone" when it is gone, "it has words, you can see them" while the card is lit. The gaps belong to the music, which steps back while somebody speaks. A speech model listened to the finished film and understood the whole script through the music.

## What went wrong on the way

- The first sheet of links showed boxes nobody can see. They belonged to closed menus. The count on screen fell from 137 to 97.
- The script said of the Backends card: "link. That is all it says." There is a hidden description, so that was too much.
- The first count of remarks taken back was 66. That was only the focus rings. Seven more were about contrast.
- The box that is 1 px wider than its neighbours is probably deliberate. It is on the list, because critwall reported it, but the film does not point at it.

## Left out

- **What critwall misses.** On the planted-fault test it misses more than half. The README gives those numbers together with the false alarms.
- **The other sites.** Counts from different pages are not a ranking.
