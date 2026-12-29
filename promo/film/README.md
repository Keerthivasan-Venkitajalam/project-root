# The film

`critwall.mp4` (and `critwall-small.mp4`, under 10 MB): the front page of vercel.com, hanging in a dark studio, taken apart into its layers and looked at by four reviewers. With a voice, music and captions. Why it looks the way it does, and what every claim rests on, is in [WHY.md](WHY.md).

An independent review. Not connected with Vercel. Everything was measured on 29 December 2026, and the page may have changed since.

```bash
cd promo/film
npm install
node make.mjs            # pictures, sound, finished files. Needs ffmpeg and Microsoft Edge
node make.mjs sound voice join # everything but the pictures
node still.mjs build/look 24 60.5   # single pictures, at these seconds
```

| File | What it is |
|---|---|
| `lines.mjs`, `times.mjs` | The scenes, how long they take, what is said, and the moments picture and sound share |
| `verify.mjs`, `site/` | The page measured by hand, without critwall, and every page in full |
| `layers.mjs`, `patches.mjs`, `layers/` | The page taken apart: ground, pictures, words, links, names. Close-ups and the eight focus rings |
| `research/` | critwall's reviews of nine pages of vercel.com |
| `lab.mjs` | The studio: sheets, cables, threads and the four instruments. All of it made in code |
| `set.mjs` | Where everything is at every moment |
| `stage.mjs`, `stage.html` | The light, the lens and the wet floor. Every picture is the average of many |
| `overlay.mjs` | The words on the picture |
| `sound.mjs` | The music and every noise. No samples |
| `render.mjs`, `still.mjs`, `sheet.sh`, `make.mjs` | All pictures, single pictures, contact sheets, the finished files |
| `workshop/` | Test pictures on the way, a sheet of the finished film |
| `voice.mjs` | Puts every phrase of the recording where its picture is, and writes the captions |
| `voice/` | The words, both recordings (`take-1.mp3` is in the film), when each word is heard, and `listen.py`, which found that out |
| `doll-house/`, `first-cut/` | The two films before this one, complete |

The films in the best quality and their sound alone are on the branch `film-masters`. How to put them together stands there.
