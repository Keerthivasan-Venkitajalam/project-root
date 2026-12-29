# The film

`critwall.mp4`: one minute, square, sound and captions, no voice yet. Why it looks the way it does is in [WHY.md](WHY.md).

```bash
npm install            # at the top of the repository
cd promo/film
node capture.mjs       # photographs the seven pages again (only if you want new pictures)
node make.mjs          # frames, sound, captions, film. Needs ffmpeg and Microsoft Edge
```

A voice: record [voice/scripts.md](voice/scripts.md), save it as `voice/1.mp3`, give each line in `lines.mjs` its `cut`, and mix it over the sound.
