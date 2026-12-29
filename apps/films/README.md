# films

Shows the films made with @kestack/film-toolkit: each one playing live or as its saved video, with the code that wrote it.

## Big picture

Each film is one file in `films/`: the building blocks one by one, and in
`films/demos/` films that teach something, and in `films/launch/` films that
show a product. The app lists them, plays the picked one
from its code, and shows that code below, with a timeline of every move. A
film this browser cannot draw live plays as its saved video instead. Light and
dark follow the page's theme.

How to write a film is in
[@kestack/film-toolkit](../../foundation/toolkits/film-toolkit/README.md).

## Usage

```sh
pnpm dev                            # the app
pnpm dev:fake                       # the app with a fake projector, no 3D
pnpm render                         # every saved video, light and dark
pnpm render blocks --sheet 12  # a sheet of pictures, to check a film
pnpm render blocks --at 7.5    # one large picture
pnpm render make-it-yours --theme light --short 1080 --samples 16
pnpm generate:voice                 # speaks lines that have no recording yet
```

- `render` needs Chrome on this machine. Saved videos are not committed, so
  run it once before you look at one in the app.
- A voice named like `Iapetus` is one of Gemini's, through OpenRouter. It needs
  `OPENROUTER_API_KEY` in `apps/films/.env`, and speaks all its new lines in one
  take, so they sound alike. To say one line again, take all lines of that film
  out of `films/voice.json`.
- `samples` is how often each frame is drawn: 4 is enough without a blurred
  lens, 16 with one. At 1080p, 16 takes far longer than the film lasts.
- `scripts/score/` composes the music, one file for each film. Its times are the
  film's. From `scripts`, run
  `uv run --no-project --python 3.12 --with numpy --with soundfile python score/<film>.py`.
  `scripts/score.py` is the older one of `connect`.
- `scripts/blender/` builds the models in `films/launch/models/`. How is in its
  [README](films/launch/models/README.md).
- `generate:voice` needs `uv`, `ffmpeg` and the Kokoro models in
  `~/.cache/kokoro`.
