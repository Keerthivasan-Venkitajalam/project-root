# The film

`critwall.mp4` (and `critwall-small.mp4`, under 10 MB): a website as a house, seven pages as seven rooms, and the real pages in between. Sound and captions, no voice yet. Why it looks the way it does, and what every claim rests on, is in [WHY.md](WHY.md).

```bash
cd promo/film/doll-house
npm install
node make.mjs            # pictures, sound, finished files. Needs ffmpeg and Microsoft Edge
node make.mjs sound join # only the sound and the finished files
node still.mjs build/look 24 60.5   # single pictures, at these seconds
```

| File | What it is |
|---|---|
| `lines.mjs` | The scenes, how long they take, what is said, and what stands on each note |
| `house.mjs`, `people.mjs` | The house and its furniture, the four inspectors. All of it made in code |
| `set.mjs` | Where everything is at every moment: camera, people, things, words |
| `stage.mjs`, `stage.html` | The light and the lens. Every picture is the average of many |
| `overlay.mjs` | The real pages: off the wall, scrolled, marked, noted, back on the wall |
| `pages.mjs`, `pages/real/` | Photographs the seven pages and measures what the film points at |
| `research/` | critwall's reviews of the seven pages |
| `sound.mjs` | A waltz and every noise in it. No samples |
| `render.mjs`, `still.mjs`, `sheet.sh`, `make.mjs` | All pictures, single pictures, contact sheets, the finished files |
| `voice/` | The words, for a voice. With a recording, give each line in `lines.mjs` its `cut` |
| `../first-cut/` | The film before this one, complete. It was rejected, and WHY.md says why |

`pages.mjs` covers the phone number and the mail address on the pages before it takes a picture.
